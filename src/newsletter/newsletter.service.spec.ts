process.env.JWT_SECRET ||= 'test-only';
import { NewsletterService } from './newsletter.service';
import { confirmToken, isValidConfirmToken, isValidUnsubscribeToken, unsubscribeToken } from './unsubscribe-token';

function build(modified: number) {
  const model: any = { updateOne: jest.fn(async () => ({ modifiedCount: modified })) };
  const email: any = { sendNewsletterConfirm: jest.fn(async () => undefined), sendNewsletterWelcome: jest.fn(async () => undefined) };
  return { s: new NewsletterService(model, email), model, email };
}

describe('newsletter', () => {
  it('typing an address only asks to confirm; it is not subscribed yet', async () => {
    const { s, model, email } = build(1);
    await s.subscribe({ email: ' Ana@Mail.com ' });
    expect(model.updateOne.mock.calls[0][1].$setOnInsert).toEqual({ email: 'ana@mail.com', isActive: false });
    expect(email.sendNewsletterConfirm).toHaveBeenCalledWith('ana@mail.com');
    expect(email.sendNewsletterWelcome).not.toHaveBeenCalled();
  });

  it('asked again the same day, or already subscribed: no email, and the same answer', async () => {
    const first = build(1); const again = build(0);
    expect(await again.s.subscribe({ email: 'a@b.co' })).toEqual(await first.s.subscribe({ email: 'a@b.co' }));
    expect(again.email.sendNewsletterConfirm).not.toHaveBeenCalled();
  });

  it('the two links cannot be swapped, or used for another address', () => {
    expect(isValidConfirmToken('a@b.co', confirmToken('a@b.co'))).toBe(true);
    expect(isValidConfirmToken('a@b.co', unsubscribeToken('a@b.co'))).toBe(false);
    expect(isValidConfirmToken('c@d.co', confirmToken('a@b.co'))).toBe(false);
    expect(isValidUnsubscribeToken('a@b.co', unsubscribeToken('a@b.co'))).toBe(true);
  });
});
