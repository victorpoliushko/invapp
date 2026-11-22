import { Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, SetMetadata, UseGuards, UsePipes, ValidationPipe } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { UsersService } from "./users.service";
import { CreateUserDto } from "./dto/CreateUser.dto";
import { UpdateUserDto } from "./dto/UpdateUser.dto";
import { Role, User } from "@prisma/client";
import { GetUser } from "src/auth/decorators/GetUser.decorator";
import { Roles } from "src/auth/decorators/roles.decorator";
import { RolesGuard } from "src/auth/guards/roles/roles.guard";
import { AllowUnverified } from "src/auth/decorators/allow-unverified.decorator";

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get(':id')
  @AllowUnverified()
  @UseGuards(AuthGuard('jwt'))
  getUser(@Param('id') id: string, @GetUser() user: User) {
    assertSelfOrAdmin(id, user);
    return this.usersService.getUser(id);
  }

  @Get()
  @UsePipes(new ValidationPipe())
  @UseGuards(AuthGuard('jwt'))
  async getUserByEmail() {
    
  }

  @Post()
  @Roles(Role.ADMIN)
  @UsePipes(new ValidationPipe())
  createUser(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'))
  @UsePipes(new ValidationPipe())
  updateUser(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto, @GetUser() user: User) {
    assertSelfOrAdmin(id, user);
    if (updateUserDto.role !== undefined && user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only admins can change roles');
    }
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  @AllowUnverified()
  @UseGuards(AuthGuard('jwt'))
  deleteUser(@Param('id') id: string, @GetUser() user: User) {
    assertSelfOrAdmin(id, user);
    return this.usersService.delete(id);
  }

}

function assertSelfOrAdmin(targetId: string, user: User) {
  if (user.id !== targetId && user.role !== Role.ADMIN) {
    throw new ForbiddenException("You can only access your own account");
  }
}
