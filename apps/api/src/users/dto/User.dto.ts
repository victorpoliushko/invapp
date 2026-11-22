import { Role } from "@prisma/client";
import { Exclude } from "class-transformer";
import { IsDefined, IsEmail, IsEnum, IsNotEmpty, IsString } from "class-validator";

export class UserDto {
  @IsDefined()
  @IsNotEmpty()
  id: string
  
  @IsDefined()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  phoneNumber?: string;

  @IsEmail()
  email: string;

  @Exclude()
  hashedRefreshToken?: string;

  @Exclude()
  password: string;

  @Exclude()
  passwordResetTokenHash?: string;

  @Exclude()
  passwordResetExpiresAt?: Date;

  @Exclude()
  emailVerificationTokenHash?: string;

  @Exclude()
  emailVerificationExpiresAt?: Date;

  emailVerifiedAt?: Date | null;

  @IsDefined()
  @IsNotEmpty()
  @IsEnum(Role)
  role: Role;

  @IsString()
  defaultCurrency: string;
}
