import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { FlagStatus } from '@prisma/client';

export class CreateFlagDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  details?: string;

  @IsOptional()
  @IsString()
  postId?: string;

  @IsOptional()
  @IsString()
  commentId?: string;
}

export class ReviewFlagDto {
  @IsEnum([FlagStatus.APPROVED, FlagStatus.REJECTED])
  status!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @MaxLength(300)
  resolutionNote?: string;

  @IsOptional()
  @IsBoolean()
  deleteTarget?: boolean;
}