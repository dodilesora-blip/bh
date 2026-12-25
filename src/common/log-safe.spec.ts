import 'reflect-metadata';
import { IsEmail, MinLength, ValidateNested, validateSync } from 'class-validator';
import { Type, plainToInstance } from 'class-transformer';
import { maskPhone, refusedFields } from './log-safe';

class Inner { @MinLength(8) password: string; }
class Form {
  @IsEmail() email: string;
  @MinLength(8) password: string;
  @ValidateNested() @Type(() => Inner) inner: Inner;
}

describe('refusedFields', () => {
  const errors = validateSync(plainToInstance(Form, { email: 'not-mail', password: 'hunter2', inner: { password: 'abc123' } }));

  it('names the refused fields, nested ones too', () => {
    expect(refusedFields(errors)).toEqual([
      { field: 'email', rules: ['isEmail'] },
      { field: 'password', rules: ['minLength'] },
      { field: 'inner.password', rules: ['minLength'] },
    ]);
  });

  it('never keeps what was typed', () => {
    const line = JSON.stringify(refusedFields(errors));
    for (const typed of ['hunter2', 'abc123', 'not-mail']) expect(line).not.toContain(typed);
  });
});

describe('maskPhone', () => {
  it('keeps two digits', () => {
    expect(maskPhone('237677123456')).toBe('…56');
    expect(maskPhone(undefined)).toBe('none');
  });
});
