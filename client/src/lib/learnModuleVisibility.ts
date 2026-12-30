export function currentModuleNumberForUnit(
  modules: ReadonlyArray<{ number: number; unitNumbers: readonly number[] }>,
  currentUnit: number,
): number {
  const match = modules.find((module) => module.unitNumbers.includes(currentUnit));
  return match?.number ?? 1;
}

export function initialVisibleModuleCount(
  moduleNumbers: readonly number[],
  currentModuleNumber: number,
): number {
  if (moduleNumbers.length === 0) return 0;
  const floor = Math.max(1, currentModuleNumber);
  const count = moduleNumbers.filter((number) => number <= floor).length;
  return Math.max(1, count);
}

export function visibleModuleCount(
  moduleNumbers: readonly number[],
  currentModuleNumber: number,
  extraModules: number,
  hashModuleNumber: number | null,
): number {
  const initial = initialVisibleModuleCount(moduleNumbers, currentModuleNumber);
  const fromHash =
    hashModuleNumber == null
      ? 0
      : moduleNumbers.filter((number) => number <= hashModuleNumber).length;
  return Math.min(
    moduleNumbers.length,
    Math.max(initial + Math.max(0, extraModules), fromHash),
  );
}
