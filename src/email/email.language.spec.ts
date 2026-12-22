import { EmailService } from './email.service';

function build(appLanguage?: string, found = true) {
  const config: any = { get: (_k: string, d?: any) => d };
  const userModel: any = {
    findOne: jest.fn(() => ({ select: () => ({ lean: () => ({ exec: () => Promise.resolve(found ? { appLanguage } : null) }) }) })),
  };
  const service = new EmailService(config, userModel);
  const sent: any[] = [];
  (service as any).safeSendMail = jest.fn(async (o: any) => { sent.push(o); });
  return { service, sent, userModel };
}

describe('emails in the recipient app language', () => {
  it('a French app gets a French email, subject, HTML and text', async () => {
    const { service, sent, userModel } = build('fr');
    await service.sendBookingConfirmationEmail('Ana@Example.com', 'Ana', {
      propertyTitle: 'Villa', checkIn: '2026-12-01', checkOut: '2026-12-03', nights: 2, totalAmount: 50000, currency: 'XAF', bookingId: 'b1',
    });
    expect(userModel.findOne).toHaveBeenCalledWith({ email: 'ana@example.com' });
    expect(sent[0].subject).toBe('Réservation confirmée — Villa');
    expect(sent[0].html).toContain('Votre réservation est confirmée !');
    expect(sent[0].html).toContain('Bonjour Ana,');
    expect(sent[0].html).toContain('Arrivée');
    expect(sent[0].text).toContain('Arrivée : 2026-12-01');
  });

  it.each([['en'], [undefined]])('app language %s stays in English', async (lang) => {
    const { service, sent } = build(lang);
    await service.sendPasswordResetEmail('a@b.co', 'Ana', 'tok');
    expect(sent[0].subject).toBe('Reset Your HoroHouse Password');
    expect(sent[0].html).toContain('Hi Ana,');
  });

  it('an address that is not an account gets English', async () => {
    const { service, sent } = build(undefined, false);
    await service.sendNewsletterWelcome('new@reader.co');
    expect(sent[0].subject).toBe('Welcome to the HoroHouse Newsletter!');
  });

  it('no name: a natural French greeting', async () => {
    const { service, sent } = build('fr');
    await service.sendWelcomeEmail('a@b.co');
    expect(sent[0].html).toContain('Bienvenue !');
    expect(sent[0].text).toMatch(/^Bonjour,\n/);
  });

  it('an admin message keeps its own words; only the frame is translated', async () => {
    const { service, sent } = build('fr');
    await service.sendAdminNotificationEmail('a@b.co', 'Ana', 'Maintenance tonight', 'We will be down at 2am.', '/news');
    expect(sent[0].subject).toBe('Maintenance tonight — HoroHouse');
    expect(sent[0].html).toContain('We will be down at 2am.');
    expect(sent[0].html).toContain('Voir les détails');
  });

  it('a failed lookup still sends, in English', async () => {
    const { service, sent, userModel } = build('fr');
    userModel.findOne.mockImplementation(() => { throw new Error('db down'); });
    await service.sendWelcomeEmail('a@b.co', 'Ana');
    expect(sent[0].subject).toBe('Welcome to HoroHouse!');
  });

  it('every email has the store badges, the social links and escapes listing titles', async () => {
    const { service, sent } = build('fr');
    await service.sendBookingConfirmationEmail('a@b.co', 'Ana', {
      propertyTitle: '<img src=x onerror=alert(1)>', checkIn: '2026-12-01', checkOut: '2026-12-03', nights: 2, totalAmount: 50000, currency: 'XAF', bookingId: 'b1',
    });
    const html: string = sent[0].html;
    expect(html).toContain('/email/badge-app-store.png');
    expect(html).toContain('https://play.google.com/store/apps/details?id=com.horohouse.app');
    expect(html).toContain('/email/social-tiktok.png');
    expect(html).toContain('/email/art-calendar.png');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
  });

  it('greets by first name, never by the email address', async () => {
    const { service, sent, userModel } = build('fr');
    // the name passed is the address: the account's own name is used instead
    userModel.findOne.mockImplementation(() => ({ select: () => ({ lean: () => ({ exec: () => Promise.resolve({ appLanguage: 'fr', name: 'danwe kamga' }) }) }) }));
    await service.sendAdminNotificationEmail('danwe@mail.com', 'danwe@mail.com', 'Info', 'Bonjour');
    expect(sent[0].html).toContain('Bonjour Danwe,');
    expect(sent[0].html).not.toContain('Bonjour danwe@mail.com');
  });

  it('with no real name, says just Hi', async () => {
    const { service, sent } = build('en');
    await service.sendWelcomeEmail('x@y.co', 'x@y.co');
    expect(sent[0].text.startsWith('Hi,')).toBe(true);
    expect(sent[0].html).not.toContain('x@y.co,');
  });
});
