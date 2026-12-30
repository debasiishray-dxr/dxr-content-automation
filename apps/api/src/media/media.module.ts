import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { LocalFilesystemStorageAdapter } from './storage/local-filesystem-storage.adapter';
import { MEDIA_STORAGE_ADAPTER } from './storage/media-storage.adapter';

@Module({
  controllers: [MediaController],
  providers: [
    {
      provide: MEDIA_STORAGE_ADAPTER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnv, true>) => {
        const storageDir = configService.get('MEDIA_STORAGE_DIR', { infer: true });
        return new LocalFilesystemStorageAdapter(storageDir);
      },
    },
    MediaService,
  ],
  exports: [MediaService, MEDIA_STORAGE_ADAPTER],
})
export class MediaModule {}
