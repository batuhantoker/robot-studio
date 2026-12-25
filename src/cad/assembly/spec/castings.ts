/** A robot as one casting per chain body, meeting at flat interfaces, with its drives seated inside them. */
import * as THREE from 'three';
import { linkJointStart } from '../../../core/chain/model/from-spec';
import { identityTransform } from '../../../core/math/linear/transform';
import type { Vec3 } from '../../../core/math/linear/vec';
import { dot } from '../../../core/math/linear/vec';
import { JOINT_KINDS } from '../../../core/robot/joints/kinds';
import type { BodyDesign } from '../../../core/robot/schema/design/body';
import type { LinkSpec, RobotSpec } from '../../../core/robot/schema/types';
import { lowestSolidZ } from '../../common/lowest';
import type { MaterialSet } from '../../materials/library';
import { bakeSlot } from '../../parts/castings/bake/store';
import { buildCasting, wallOf } from '../../parts/castings/casting';
import { coat } from '../../parts/castings/coat';
import { buildConduit } from '../../parts/castings/conduit';
import { seatedDrive } from '../../parts/castings/drive';
import { inset, within } from '../../parts/castings/field/combine';
import type { Field } from '../../parts/castings/field/primitives';
import { type Solid, carve, piece } from '../../parts/castings/field/solid';
import { planChain } from '../../parts/castings/plan/chain';
import { type Cast, castBody, cellFor } from '../../parts/castings/recipe/body';
import { bodyEnds } from '../../parts/castings/recipe/ends';
import { seatedSlide } from '../../parts/castings/slide';
import { madeParts } from '../../parts/made';
import type { JointModule } from '../../parts/types';
import { JOINT_MODULES } from '../../registry/joint-modules';
import { buildBase } from './base';
import type { SpecBody } from './body';
import { moduleClearance } from './clearance';
import { openingsOf } from './openings';
import { type Gap, poseSlots, type Slot } from './slots';

const tagModule = (g: THREE.Object3D, id: string) => ((g.userData.module = id), g);

/** A robot with no design data is one being edited, rebuilt on every change: a coarser mesh keeps that near 0.3 s. */
const DRAFT_CELL = 3;

/** Empty stages for a joint with no hardware. */
const virtualModule = (link: LinkSpec): JointModule => ({ stages: [new THREE.Group(), ...link.dofs.map(() => new THREE.Group())], exit: () => 0, indicators: [], size: 0 });

const overlap = (a: Cast, b: Cast, by: number) => [0, 1, 2].every((i) => a.lo[i] - by < b.hi[i] && b.lo[i] - by < a.hi[i]);

export function castingBody(spec: RobotSpec, mats: MaterialSet, root: THREE.Group): SpecBody {
  const plan = planChain(spec);
  const starts = linkJointStart(spec);
  const named = spec.design?.paint ?? {};
  const paintOf = (d: BodyDesign | undefined) => ({ body: named[d?.paint ?? 'shell'], named });
  const draft = (k: number): BodyDesign => ({ cell: cellFor(Math.max(...bodyEnds(plan, k).map((e) => e.side.radius), 0)) * DRAFT_CELL, draft: true });
  const bodyDesign = (k: number) => (!spec.design ? draft(k) : k < 0 ? spec.design.base : spec.design.links?.[spec.links[k].name]);
  // By the body's own size, as the casting takes it: a drive's mounts sit on that wall.
  const wallAt = (k: number) => wallOf(bodyDesign(k), Math.max(...bodyEnds(plan, k).map((e) => e.side.radius), 0));
  const moduleOfBody = (k: number) => (k < 0 ? 'base' : `link:${spec.links[k].name}`);
  const built = plan.joints.map((j) => {
    if (j.kind === 'module') return JOINT_MODULES[j.link.joint]({ mats, link: j.link, index: j.index });
    if (j.kind === 'virtual') return virtualModule(j.link);
    if (j.kind !== 'slide') return seatedDrive(mats, j, plan.gap, wallAt(j.index - 1), wallAt(j.index));
    const rail = j.slide!.form === 'rail';
    return seatedSlide(mats, j, plan.gap, wallAt(rail ? j.index : j.index - 1), moduleOfBody(rail ? j.index - 1 : j.index), named);
  });
  const slots: Slot[] = [];
  const modules: SpecBody['modules'] = [];
  const gaps: Gap[] = [];
  const clearance: Field[] = [];
  spec.links.forEach((link, k) => {
    const m = built[k];
    const id = `joint:${link.name}`;
    modules.push({ id, label: link.name, kind: JOINT_KINDS[link.joint].label, joints: link.dofs.map((_, i) => starts[k] + i) });
    m.stages.forEach((stage, i) => {
      const dof = starts[k] + i - 1;
      slots.push({ group: tagModule(stage, id) as THREE.Group, frame: (f) => (i === 0 ? f.pre[starts[k]] : f.frames[dof]), body: i === 0 ? starts[k] - 1 : dof, before: starts[k] + i, enclosed: plan.joints[k].kind !== 'module' });
      root.add(stage);
    });
    // A joint opens along the link's own axis; the plan may have turned that to run from parent to child.
    const slide = plan.joints[k].slide;
    const way = (link.joint === 'revolute' && dot(plan.joints[k].axis, link.axis) < 0) || (slide?.form === 'rail' && slide.foot) ? -1 : 1;
    const along = plan.joints[k].drive?.along;
    link.dofs.forEach(() => gaps.push(along ? { by: (m.size * 1.3) / link.dofs.length, along } : (way * m.size * 1.3) / link.dofs.length));
    if (plan.joints[k].kind === 'module') clearance.push(...moduleClearance(m, plan.joints[k].origin, plan.gap));
  });
  const earlier: { cast: Cast; slid: number }[] = [];
  /** Slides between the base and body `k`: bodies a slide apart do not stay where the zero pose has them. */
  const slidesTo = (k: number) => plan.joints.slice(0, k + 1).filter((j) => j.kind === 'slide').length;
  const finish = (cast: Cast, k: number): Solid => {
    let solid = cast.solid;
    // Interfaces set by hand are the design's own promise, and a robot with none needs this net.
    if (!spec.design?.joints) for (const { cast: before, slid } of earlier) if (slid === slidesTo(k) && overlap(cast, before, plan.gap)) solid = carve(solid, piece(within(inset(before.solid.f, -plan.gap), before.lo, before.hi, before.pad - plan.gap)));
    for (const c of clearance) solid = carve(solid, piece(c));
    return solid;
  };
  const keepClear = (cast: Cast): Cast => ({ ...cast, bores: [...(cast.bores ?? []), ...clearance] });
  const castLink = (k: number) => {
    const link = spec.links[k];
    const j = plan.joints[k];
    const design = bodyDesign(k);
    const ends = bodyEnds(plan, k);
    const cast = castBody(ends, j.origin, design, plan.gap);
    if (design?.made) built[k].stages.at(-1)!.add(tagModule(madeParts(mats, design.made, named), `link:${link.name}`));
    if (!cast) {
      if (design?.made) modules.push({ id: `link:${link.name}`, label: design.label ?? `${link.name} link`, kind: 'Link', joints: [] });
      return;
    }
    const g = buildCasting(mats, keepClear(cast), finish(cast, k), openingsOf(spec, plan, k, wallOf(design, cast.size)), ends.map((e) => e.n), j.origin, design, design?.label ?? `${link.name} casting`, paintOf(design), bakeSlot(spec, k));
    earlier.push({ cast, slid: slidesTo(k) });
    if (!g) return;
    built[k].stages.at(-1)!.add(tagModule(g, `link:${link.name}`));
    modules.push({ id: `link:${link.name}`, label: `${link.name} link`, kind: 'Link', joints: [] });
  };
  spec.links.forEach((_, k) => castLink(k));
  // A body can be nothing but a bar: its own quill, or the rail the next one rides.
  plan.joints.forEach((j, k) => {
    const owner = j.slide?.form === 'rail' ? k - 1 : k;
    if (j.slide && owner >= 0 && !modules.some((m) => m.id === moduleOfBody(owner))) modules.push({ id: moduleOfBody(owner), label: `${spec.links[owner].name} link`, kind: 'Link', joints: [] });
  });
  const run = spec.design?.conduit;
  const conduit = run ? buildConduit(mats, run.r, run.rise) : null;
  if (run && conduit) {
    coat(conduit.mesh, mats, named[run.paint ?? '']);
    // A section has nothing to show in a cable: cut, it would only leave a broken arch in the air.
    conduit.mesh.userData.cut = 1;
    root.add(tagModule(conduit.mesh, `link:${run.start.link}`));
  }
  /** Where a point on a body is now, in the assembly's frame. */
  const onBody = ({ link, at }: { link: string; at: Vec3 }) => {
    const stage = built[spec.links.findIndex((l) => l.name === link)].stages.at(-1)!;
    return new THREE.Vector3(...at).applyQuaternion(stage.quaternion).add(stage.position);
  };
  return {
    slots,
    modules,
    gaps,
    follow: () => void (run && conduit?.form(onBody(run.start), onBody(run.end))),
    indicators: built.flatMap((m, k) => spec.links[k].dofs.map((_, i) => m.indicators[i] ?? null)),
    lastStage: built[built.length - 1].stages.at(-1)!,
    stand: (home) => {
      poseSlots(slots, home, gaps, 0);
      // Nothing stands on the floor but what rides the first joint.
      if (plan.joints[0].kind === 'virtual' && !spec.design?.joints?.[spec.links[0].name]?.pin) return Math.min(0, lowestSolidZ(root));
      const design = spec.design?.base;
      const { baseSlot, floorZ } = buildBase(spec, mats, plan, lowestSolidZ(root), (cast, ends) =>
        buildCasting(mats, keepClear(cast), finish(cast, -1), openingsOf(spec, plan, -1, wallOf(design, cast.size)), ends.map((e) => e.n), [0, 0, 0], design, design?.label ?? 'Base casting', paintOf(design), bakeSlot(spec, -1)));
      root.add(tagModule(baseSlot, 'base'));
      slots.push({ group: baseSlot, frame: () => identityTransform(), body: -1, before: 0 });
      modules.unshift({ id: 'base', label: design?.label ?? 'Base', kind: 'Base', joints: [] });
      return floorZ;
    },
  };
}

