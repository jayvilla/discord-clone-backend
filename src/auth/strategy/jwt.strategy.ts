import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { Request } from "express";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request): string | null => req?.cookies?.["jwt"] ?? null, // 👈 matches your cookie name
      ]),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || "supersecret",
    });
  }

  async validate(payload: { sub: string; email?: string }) {
    // return whatever you want to attach to req.user
    return { userId: payload.sub, email: payload.email };
  }
}
