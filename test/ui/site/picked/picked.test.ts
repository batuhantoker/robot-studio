import { expect, it } from 'vitest';
import { nameOf, pickedOn } from '@/ui/site/picked/picked';
import { deskOf } from '../../../support/site/desk';
import { item } from '../../../support/site/made';

it('is one thing, a robot, or several by their number', () => {
  const desk = deskOf([item('belt-1'), item('belt-2', 0, 3)], ['main', 'r2']), { site } = desk;
  expect(pickedOn(desk).ids).toEqual([]);
  site.pick('belt-2');
  expect(pickedOn(desk)).toMatchObject({ name: 'Belt 2', thing: { item: { id: 'belt-2' } }, robot: undefined });
  site.pick('r2');
  expect(pickedOn(desk)).toMatchObject({ name: 'Robot r2', robot: { key: 'r2' }, thing: undefined });
  site.pick('belt-1', 'r2');
  expect(pickedOn(desk)).toEqual({ ids: ['belt-1', 'r2'], name: '2 things' });
});

it('is called as the user called it', () => {
  const desk = deskOf([item('belt-1')]);
  desk.site.edit('belt-1', { name: 'Main line' });
  expect(nameOf(desk, 'belt-1')).toBe('Main line');
});
