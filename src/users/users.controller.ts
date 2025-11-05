import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiResponse({ status: 200, description: 'List all users.' })
  getAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  @ApiResponse({ status: 200, description: 'Get a single user by ID.' })
  getOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @ApiResponse({ status: 201, description: 'Create a new user.' })
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }
}
