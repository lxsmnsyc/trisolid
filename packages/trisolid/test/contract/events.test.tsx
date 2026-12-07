import { describe, it } from 'vitest';

describe('events contract', () => {
  it.todo('calls onClick on the nearest hit first, then on farther hits');
  it.todo('bubbles an event through ancestors that have handlers');
  it.todo('sets object to the hit and eventObject to the object whose handler runs');
  it.todo('stops bubbling and farther hits on stopPropagation');
  it.todo('fires onClick only when pointerdown and pointerup hit the same object');
  it.todo('does not fire onClick when the pointer moved 3 CSS pixels or more');
  it.todo('fires onPointerEnter and onPointerLeave from the hovered set on pointermove');
  it.todo('fires onPointerLeave for every hovered object when the pointer leaves the canvas');
  it.todo('fires onPointerOver and onPointerOut and bubbles them');
  it.todo('calls onPointerMissed for a click that hits no object with handlers');
  it.todo('sets instanceId from the intersection on an InstancedMesh hit');
  it.todo('reads handlers when the event fires, so a swapped handler needs no re-registration');
  it.todo('raycasts only objects with at least one handler');
  it.todo('ends registration when the owner of useEvents is disposed');
  it.todo('raycasts once per DOM event');
});
