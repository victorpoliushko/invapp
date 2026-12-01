import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class AppleSignInDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  identityToken: string;

  // Apple only sends the name on the first sign-in.
  @IsOptional()
  @IsString()
  @MaxLength(60)
  givenName?: string;
}
