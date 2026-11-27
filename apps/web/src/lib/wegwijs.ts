import { getWegwijs, type WegwijsUnit } from "@knm/content";

/**
 * Wegwijs: everyday Dutch beside the KNM course (content: packages/content/wegwijs/). Units and situations are all
 * open (no locks); a situation's test keeps its score like a lesson's, under "wegwijs-<unit>-<n>", so passed
 * situations join review. While selling is on, units after the first need access, like the KNM themes.
 * Addresses: /<locale>/wegwijs/ and /<locale>/wegwijs/<unit>/<n>/.
 */
export const units = (): WegwijsUnit[] => getWegwijs();
export const wegwijsPath = (locale: string) => `/${locale}/wegwijs/`;
export const situationPath = (locale: string, unit: string, n: number) => `/${locale}/wegwijs/${unit}/${n}/`;
export const situationKey = (unit: string, n: number) => `wegwijs-${unit}-${n}`;
