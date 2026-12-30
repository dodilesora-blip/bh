import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AudienceController } from './audience.controller';
import { AudienceEvent, AudienceEventSchema, AudienceLeftOut, AudienceLeftOutSchema, AudienceLive, AudienceLiveSchema, AudienceStep, AudienceStepSchema, AudienceVisitor, AudienceVisitorSchema } from './audience.schemas';
import { AudienceService } from './audience.service';

@Module({
  imports: [MongooseModule.forFeature([
    { name: AudienceVisitor.name, schema: AudienceVisitorSchema },
    { name: AudienceEvent.name, schema: AudienceEventSchema },
    { name: AudienceLive.name, schema: AudienceLiveSchema },
    { name: AudienceStep.name, schema: AudienceStepSchema },
    { name: AudienceLeftOut.name, schema: AudienceLeftOutSchema },
  ])],
  controllers: [AudienceController],
  providers: [AudienceService],
})
export class AudienceModule {}
