import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AccountsListResponse } from '@dxr/shared';
import { SessionGuard } from '../auth/session.guard';
import { AccountsService } from './accounts.service';

@ApiTags('accounts')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  @ApiOperation({ summary: 'List the four supported social platform connection slots' })
  async listAccounts(): Promise<AccountsListResponse> {
    return this.accountsService.listAccounts();
  }
}
