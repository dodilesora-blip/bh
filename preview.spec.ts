import { EmailService } from './src/email/email.service';
it('preview', async () => {
  const config: any = { get: (k: string, d?: any) => (k === 'FRONTEND_URL' ? 'file:///D:/Reserved/projects/horohouse/web/client/public' : d) };
  const s = new EmailService(config, undefined);
  const out: any[] = [];
  (s as any).safeSendMail = async (o: any) => out.push(o);
  (s as any).translatorFor = async () => (_en: string, fr: string) => fr;
  await s.sendBookingConfirmationEmail('a@b.co', 'Ana', { propertyTitle: 'Villa Bonapriso', checkIn: '12 janv. 2027', checkOut: '15 janv. 2027', nights: 3, totalAmount: 186000, currency: 'FCFA', bookingId: 'b1' });
  await s.sendPasswordResetEmail('a@b.co', 'Ana', 'tok123');
  require('fs').writeFileSync('email-preview.html', `<div style="display:flex;gap:24px;align-items:flex-start;background:#eee">${out.map((o) => `<iframe style="width:600px;height:1500px;border:0;background:#fff" srcdoc="${o.html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`).join('')}</div>`);
});
