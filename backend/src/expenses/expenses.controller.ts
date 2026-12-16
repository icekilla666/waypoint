import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { SameOriginGuard } from '../auth/same-origin.guard';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { tripPageSchema } from '../trips/trip.schema';
import { expenseDeleteSchema, expenseSchema } from './expense.schema';
import { ExpensesService } from './expenses.service';
import { ExpenseSummaryService } from './expense-summary.service';

@Controller('trips/:tripId/expenses')
@UseGuards(SessionGuard, SameOriginGuard)
export class ExpensesController {
  constructor(
    private readonly expenses: ExpensesService,
    private readonly summary: ExpenseSummaryService,
  ) {}

  @Get('summary')
  @Header('Cache-Control', 'no-store')
  getSummary(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
  ) {
    return this.summary.get(request.session.user.id, tripId);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  list(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Query() query: unknown,
  ) {
    const parsed = tripPageSchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException('Некорректный номер страницы');
    return this.expenses.list(
      request.session.user.id,
      tripId,
      parsed.data.page,
    );
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  create(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Body() body: unknown,
  ) {
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Проверьте название, категорию, дату и суммы расхода',
      );
    return this.expenses.create(request.session.user.id, tripId, parsed.data);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  update(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
    @Body() body: unknown,
  ) {
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Проверьте название, категорию, дату и суммы расхода',
      );
    return this.expenses.update(
      request.session.user.id,
      tripId,
      id,
      parsed.data,
    );
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
    @Body() body: unknown,
  ) {
    const parsed = expenseDeleteSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException('Обновите список перед удалением расхода');
    return this.expenses.remove(
      request.session.user.id,
      tripId,
      id,
      parsed.data.updatedAt,
    );
  }
}
