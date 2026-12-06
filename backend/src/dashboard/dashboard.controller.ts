import { Controller, Get, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  getOverview(@CurrentUser() user: AuthUser | undefined) {
    return this.dashboardService.getOverview(user?.id);
  }
}