import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { BroadcastService } from './broadcast.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsModule } from './notifications.module';

// The server doesn't start at all when a module asks for something it can't get. No env file and a
// lazy connection: this never touches a database.
it('the notifications module has everything it needs', async () => {
  const m = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
      MongooseModule.forRoot('mongodb://127.0.0.1:1/none', { lazyConnection: true, autoCreate: false, autoIndex: false, bufferCommands: false }),
      NotificationsModule,
    ],
  }).compile();
  expect(m.get(BroadcastService)).toBeDefined();
  expect(m.get(NotificationsController)).toBeDefined();
}, 60_000);
