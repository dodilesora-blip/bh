import { AppModule } from '../app.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CheckoutModule } from './checkout.module';

const importsOf = (m: any): any[] => Reflect.getMetadata('imports', m) ?? [];

describe('Checkout module', () => {
  // NotificationsService is optional there: without the module, nobody hears about refunds to make
  it('can alert admins', () => {
    expect(importsOf(CheckoutModule)).toContain(NotificationsModule);
  });

  // A circular file import leaves "undefined" in a module's list and the server doesn't start
  it('no module of the app has a missing import', () => {
    const seen = new Set<any>();
    const visit = (m: any, from: string) => {
      const real = m?.forwardRef ? m.forwardRef() : m;
      if (real === undefined || real === null) throw new Error(`Missing import in ${from}`);
      const cls = real.module ?? real;
      if (typeof cls !== 'function' || seen.has(cls)) return;
      seen.add(cls);
      importsOf(cls).forEach((x) => visit(x, cls.name));
    };
    visit(AppModule, 'root');
    expect(seen.size).toBeGreaterThan(20);
  });
});
