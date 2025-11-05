import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import { Response } from "express";

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService
  ) {}

  // 🧩 Register new user
  async register(data: { email: string; username: string; password: string }) {
    const { email, username, password } = data;

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new BadRequestException("Email already registered");

    const hashed = await bcrypt.hash(password, 10);

    const user = await this.prisma.user.create({
      data: {
        email,
        username,
        password: hashed,
        avatarUrl: `https://api.dicebear.com/7.x/identicon/svg?seed=${username}`,
      },
      select: { id: true, email: true, username: true, avatarUrl: true },
    });

    return user;
  }

  // 🔐 Validate user credentials (used by controller)
  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException("Invalid credentials");

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new UnauthorizedException("Invalid credentials");

    const { password: _, ...safeUser } = user;
    return safeUser;
  }

  // 🪪 Generate token for given user
  async login(user: { id: string; email: string }) {
    const payload = { sub: user.id, email: user.email };
    const access_token = this.jwtService.sign(payload);
    return { access_token };
  }

  // 👋 Logout user
  async logout(res: Response) {
    res.clearCookie("auth_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });
    return { message: "Logged out successfully" };
  }

  // 👤 Current user
  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        avatarUrl: true,
        status: true,
      },
    });
    if (!user) throw new UnauthorizedException("User not found");
    return user;
  }
}
