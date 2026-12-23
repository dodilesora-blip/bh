// The app deletes several photos at the same moment. Each request must take only its own photo
// off the list, and a file is deleted only once it is known to belong to that listing or room.
import { Types } from 'mongoose';
import { PropertiesService } from './properties.service';
import { RoomsService } from '../rooms/rooms.service';
import * as cloud from '../utils/cloudinary';

jest.mock('../utils/cloudinary', () => ({
  deleteFromCloudinary: jest.fn(),
  uploadBufferToCloudinary: jest.fn(),
}));

const tick = () => new Promise((r) => setTimeout(r, 2));
const copy = (list: any[]) => list.map((x) => ({ ...x }));
const user: any = { _id: new Types.ObjectId() };
const ID = String(new Types.ObjectId());

// A small database: every read gives its own copy, as MongoDB does; $push / $pull act on the stored list
function fakeModel(stored: any) {
  const read = () => {
    const doc: any = { ...stored, images: copy(stored.images), videos: copy(stored.videos ?? []) };
    doc.save = async () => { await tick(); stored.images = copy(doc.images); stored.videos = copy(doc.videos); return doc; };
    return doc;
  };
  const query = (run: () => any) => {
    const p: any = tick().then(run);
    p.exec = () => p;
    return p;
  };
  const apply = (update: any) => {
    for (const [f, v] of Object.entries<any>(update.$pull ?? {})) stored[f] = stored[f].filter((x: any) => x.publicId !== v.publicId);
    for (const [f, v] of Object.entries<any>(update.$push ?? {})) stored[f] = [...stored[f], ...v.$each];
    return read();
  };
  return {
    findById: () => query(read),
    findByIdAndUpdate: (_id: any, update: any) => query(() => apply(update)),
    findOneAndUpdate: (filter: any, update: any) =>
      query(() => {
        const key = Object.keys(filter).find((k) => k.endsWith('.publicId'))!;
        const found = stored[key.split('.')[0]].some((x: any) => x.publicId === filter[key]);
        return found ? apply(update) : null;
      }),
  };
}

const items = (...ids: string[]) => ids.map((publicId) => ({ publicId, url: `https://x/${publicId}` }));
const ids = (list: any[]) => list.map((x) => x.publicId);
const logger = { log: () => undefined, warn: () => undefined, error: () => undefined };

function listing() {
  const stored: any = { _id: new Types.ObjectId(), ownerId: user._id, images: items('a', 'b', 'c', 'd', 'e'), videos: items('v1', 'v2', 'v3') };
  const svc: any = Object.create(PropertiesService.prototype);
  Object.assign(svc, { logger, propertyModel: fakeModel(stored), assertCanManage: () => undefined, watermarkService: { applyWatermark: async (b: any) => b } });
  return { svc, stored };
}
function room() {
  const stored: any = { _id: new Types.ObjectId(), propertyId: new Types.ObjectId(), images: items('a', 'b', 'c', 'd') };
  const svc: any = Object.create(RoomsService.prototype);
  Object.assign(svc, { logger, roomModel: fakeModel(stored), propertyModel: fakeModel({ images: [] }), assertCanManage: () => undefined });
  return { svc, stored };
}

beforeEach(() => {
  (cloud.deleteFromCloudinary as jest.Mock).mockReset().mockImplementation(tick);
  (cloud.uploadBufferToCloudinary as jest.Mock).mockReset().mockImplementation(async (_b: any, o: any) => {
    await tick();
    return { secure_url: 'https://x/new', public_id: o.publicId };
  });
});

describe('deleting several photos at once', () => {
  it('takes all of them off a listing', async () => {
    const { svc, stored } = listing();
    await Promise.all(['a', 'b', 'd', 'e'].map((x) => svc.deleteImage(ID, x, user)));
    expect(ids(stored.images)).toEqual(['c']);
    expect(cloud.deleteFromCloudinary).toHaveBeenCalledTimes(4);
  });

  it('takes all of them off for videos', async () => {
    const { svc, stored } = listing();
    await Promise.all(['v1', 'v3'].map((x) => svc.deleteVideo(ID, x, user)));
    expect(ids(stored.videos)).toEqual(['v2']);
  });

  it('takes all of them off a room', async () => {
    const { svc, stored } = room();
    await Promise.all(['a', 'b', 'd'].map((x) => svc.deleteImage(ID, x, user)));
    expect(ids(stored.images)).toEqual(['c']);
  });

  it('an upload running meanwhile does not bring them back', async () => {
    const { svc, stored } = listing();
    await Promise.all([svc.uploadImages(ID, [{ buffer: Buffer.from('') }], user), svc.deleteImage(ID, 'a', user)]);
    expect(ids(stored.images)).toHaveLength(5);
    expect(ids(stored.images)).not.toContain('a');
  });
});

describe('files that are not on this listing or room', () => {
  it('are refused, and nothing is deleted from Cloudinary', async () => {
    await expect(listing().svc.deleteImage(ID, 'someone-else', user)).rejects.toThrow('not found');
    await expect(listing().svc.deleteVideo(ID, 'someone-else', user)).rejects.toThrow('not found');
    await expect(room().svc.deleteImage(ID, 'someone-else', user)).rejects.toThrow('not found');
    expect(cloud.deleteFromCloudinary).not.toHaveBeenCalled();
  });

  it('a photo already gone from Cloudinary can still be taken off the listing', async () => {
    (cloud.deleteFromCloudinary as jest.Mock).mockRejectedValue(new Error('gone'));
    const { svc, stored } = listing();
    await svc.deleteImage(ID, 'a', user);
    expect(ids(stored.images)).toEqual(['b', 'c', 'd', 'e']);
  });
});
