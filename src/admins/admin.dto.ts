import { IsString, Length, Matches, MinLength, MaxLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @Length(1, 100)
  @Matches(/^\S+$/)
  username!: string;

  @IsString()
  @Length(1, 256)
  password!: string;
}

export class RenameAdminDto {
  @IsString()
  @Length(1, 100)
  @Matches(/^\S+$/)
  username!: string;
}

export class ChangePasswordDto {
  @IsString()
  @Length(1, 256)
  currentPassword!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(256)
  newPassword!: string;
}
