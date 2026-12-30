/** What a line builds as a file: saved with all there is to change in it, and built the way a file has it. */
import { productFile, productIn } from '../../../app/site/file/product';
import { fileNamed, textIn } from '../../../app/site/file/stage';
import { reshaped } from '../../../core/site/edit/lines/built';
import { textOf } from '../../../core/site/file/write';
import type { OwnData } from '../../../core/site/products/own/data';
import { download } from '../../dom/download';
import { h } from '../../dom/h';
import type { Desk } from '../desk';
import { type Opener, opener } from './opener';

/** `builds` is what is built there now, and how the stage has that written down where it is one of its own. */
export function productFiles({ site, note }: Pick<Desk, 'site' | 'note'>, id: string, builds: () => { id: string; own?: OwnData }): Opener {
  const open = opener('Open', 'Build what a file has in it', async (file) => {
    const { it, wrong } = await textIn(file, (text) => productIn(text, file.name));
    if (!it) return wrong;
    const { layout } = site.plant, next = layout.items.has(id) ? reshaped(layout, id, it) : layout.site;
    if (next === layout.site) note(`This is already built the way ${file.name} has it.`);
    else site.change(next);
    return [];
  });
  const save = () => {
    const { id: what, own } = builds(), file = productFile(what, own), name = fileNamed(file.builds!);
    download(name, textOf(file));
    note(`${name} has all there is to change. Edit it as text, then open it here.`);
  };
  return { ...open, els: [h('button.tb', { title: 'Save it as a file, to change it as text', onclick: save }, 'Save'), ...open.els] };
}
