import assert from 'node:assert/strict';
import {it} from 'node:test';
import {replyLines} from '../features/guidance/replyFormatting.ts';

it('renders headings and lists without damaging technical terms or the reply language', () => {
  const [heading, skill, arabic] = replyLines('## **Skills**\n- Explore [entry-level roles](https://example.org/a) and A* search.\n* جرّب البرمجة');
  assert.equal(heading?.heading, true);
  assert.equal(heading?.body, 'Skills');
  assert.equal(skill?.body, 'Explore entry-level roles and A* search.');
  assert.equal(arabic?.rtl, true);
  assert.equal(arabic?.bullet, true);
});
