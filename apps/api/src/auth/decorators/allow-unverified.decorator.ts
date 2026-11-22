import { SetMetadata } from "@nestjs/common";

export const ALLOW_UNVERIFIED_KEY = "ALLOW_UNVERIFIED";
export const AllowUnverified = () => SetMetadata(ALLOW_UNVERIFIED_KEY, true);
