import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { isAppRedirect } from '../../app-redirect';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  // The mobile app passes ?redirect=<app url>; Google hands it back as `state`
  // so the callback knows to send the tokens to the app instead of the web.
  getAuthenticateOptions(context: ExecutionContext) {
    const redirect = context.switchToHttp().getRequest().query?.redirect;
    return isAppRedirect(redirect) ? { state: redirect } : {};
  }
}
