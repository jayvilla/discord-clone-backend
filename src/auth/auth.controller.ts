import {
  Controller,
  Post,
  Body,
  Get,
  Res,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./guard/jwt.guard";
import { Response } from "express";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // 🧩 Register
  @Post("register")
  async register(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const user = await this.authService.register(body);
    const { access_token } = await this.authService.login(user);

    res.cookie("auth_token", access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" ? true : false,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
      maxAge: 1000 * 60 * 60, // 1 hour
    });

    console.log("✅ Cookie set for:", user.email);
    return { user };
  }

  // 🔐 Login
  @Post("login")
  async login(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const user = await this.authService.validateUser(body.email, body.password);
    const { access_token } = await this.authService.login(user);

    res.cookie("auth_token", access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" ? true : false,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
      maxAge: 1000 * 60 * 60,
    });

    console.log("✅ Cookie set for:", user.email);
    return { user };
  }

  // 🚪 Logout
  @Post("logout")
  async logout(@Res({ passthrough: true }) res: Response) {
    return this.authService.logout(res);
  }

  // 👤 Me
  @UseGuards(JwtAuthGuard)
  @Get("me")
  async me(@Req() req: any) {
    return this.authService.me(req.user.userId);
  }
}
