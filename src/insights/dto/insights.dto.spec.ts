import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { CreatePostDto, UpdatePostDto } from './insights.dto';

// The same rules as main.ts: a field the form sends and the DTO doesn't know refuses the whole save
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } });
const id = '65f0c0c0c0c0c0c0c0c0c0c0';
const sent = {
  title: 'A title', excerpt: 'A summary', content: { type: 'doc', content: [] }, author: id, category: id, tags: [], postType: 'market_report', lang: 'fr', isFeatured: false,
  coverImage: { url: 'https://example.test/a.jpg', publicId: 'a', width: 1200, height: 630 },
  seo: { metaTitle: 'A title', metaDescription: 'A summary', ogTitle: 'A title', ogDescription: 'A summary', ogImage: 'https://example.test/a.jpg' },
};

describe('what the article editor sends', () => {
  it('is accepted when an article is created or changed', async () => {
    await expect(pipe.transform(sent, { type: 'body', metatype: CreatePostDto })).resolves.toMatchObject({ lang: 'fr', postType: 'market_report' });
    await expect(pipe.transform({ ...sent, coverImage: null }, { type: 'body', metatype: UpdatePostDto })).resolves.toMatchObject({ lang: 'fr', coverImage: null });
  });
  it('changes nothing that was not sent', async () => {
    const r = await pipe.transform({ title: 'New' }, { type: 'body', metatype: UpdatePostDto });
    expect(Object.keys(r)).toEqual(['title']);
  });
  it('refuses an unknown language or kind', async () => {
    await expect(pipe.transform({ ...sent, lang: 'xx' }, { type: 'body', metatype: CreatePostDto })).rejects.toThrow();
    await expect(pipe.transform({ ...sent, postType: 'news' }, { type: 'body', metatype: CreatePostDto })).rejects.toThrow();
  });
});
