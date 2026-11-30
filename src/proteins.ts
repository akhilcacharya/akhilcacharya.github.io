// Builds public/proteins.json from real structures in the Protein Data Bank (rcsb.org).
// Run `bun run proteins` after changing the list below; the output is committed, so the
// site build itself never needs the network.
//
// For each protein it keeps, per amino acid along the chain:
//   seq  the amino acid (one letter): what the chain is made of
//   ss   H = coiled helix, E = pleated sheet, C = loop: how that stretch is folded
//   b    how much it wobbled in the experiment, 0 (still) to 1 (floppy), from B-factors
//   ca   where its backbone sits, centred on the protein and scaled to a radius of about 1
// and, for proteins caught holding DNA, the DNA's two backbones and its base-pair rungs.

import { join } from "node:path";

type Entry = { id: string; chain: string; dna?: [string, string]; name: string; about: string; wiki: string };

const ENTRIES: Entry[] = [
  {
    id: "2A07",
    chain: "J",
    dna: ["A", "B"],
    name: "FOXP2",
    wiki: "https://en.wikipedia.org/wiki/FOXP2",
    about: "A gene switch. It grips DNA to control genes that help build the brain's speech circuits.",
  },
  {
    id: "1CLL",
    chain: "A",
    name: "Calmodulin",
    wiki: "https://en.wikipedia.org/wiki/Calmodulin",
    about: "Catches calcium and passes the signal on, in nerve cells and almost every other cell.",
  },
  {
    id: "1EMA",
    chain: "A",
    name: "Green fluorescent protein",
    wiki: "https://en.wikipedia.org/wiki/Green_fluorescent_protein",
    about: "A barrel of strands with a light inside. It came from a jellyfish and lit up biology.",
  },
  {
    id: "1MBN",
    chain: "A",
    name: "Myoglobin",
    wiki: "https://en.wikipedia.org/wiki/Myoglobin",
    about: "Holds oxygen in muscle. In 1958 it became the first protein anyone saw in 3D.",
  },
  {
    id: "1UBQ",
    chain: "A",
    name: "Ubiquitin",
    wiki: "https://en.wikipedia.org/wiki/Ubiquitin",
    about: "A small tag that marks worn-out proteins for recycling.",
  },
];

const ONE_LETTER: Record<string, string> = {
  ALA: "A", ARG: "R", ASN: "N", ASP: "D", CYS: "C", GLN: "Q", GLU: "E", GLY: "G", HIS: "H", ILE: "I",
  LEU: "L", LYS: "K", MET: "M", PHE: "F", PRO: "P", SER: "S", THR: "T", TRP: "W", TYR: "Y", VAL: "V",
  MSE: "M", // selenomethionine, a stand-in for methionine used in crystal work
};

type Vec = [number, number, number];
const col = (line: string, from: number, to: number) => line.slice(from - 1, to).trim();
const xyz = (line: string): Vec => [+col(line, 31, 38), +col(line, 39, 46), +col(line, 47, 54)];

async function build(entry: Entry) {
  const url = `https://files.rcsb.org/download/${entry.id}.pdb`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const lines = (await res.text()).split("\n");

  // Backbone (alpha carbon) of each amino acid in the chosen chain, first model only.
  const residues: { key: string; num: number; aa: string; at: Vec; b: number }[] = [];
  const dnaP: Record<string, Vec[]> = {};
  const dnaC1: Record<string, Vec[]> = {};
  for (const line of lines) {
    if (line.startsWith("ENDMDL")) break;
    if (!line.startsWith("ATOM") && !line.startsWith("HETATM")) continue;
    const alt = line[16];
    if (alt !== " " && alt !== "A") continue;
    const atom = col(line, 13, 16);
    const chain = line[21]!;
    if (chain === entry.chain && atom === "CA") {
      const aa = ONE_LETTER[col(line, 18, 20)];
      if (!aa) continue;
      const key = col(line, 23, 27);
      if (residues.at(-1)?.key === key) continue;
      residues.push({ key, num: +col(line, 23, 26), aa, at: xyz(line), b: +col(line, 61, 66) });
    }
    if (entry.dna?.includes(chain)) {
      if (atom === "P") (dnaP[chain] ??= []).push(xyz(line));
      if (atom === "C1'") (dnaC1[chain] ??= []).push(xyz(line));
    }
  }

  // Helix and sheet ranges from the file's own HELIX and SHEET records.
  const ss = residues.map(() => "C");
  const mark = (chain: string, from: number, to: number, kind: string) => {
    if (chain !== entry.chain) return;
    residues.forEach((r, i) => {
      if (r.num >= from && r.num <= to) ss[i] = kind;
    });
  };
  for (const line of lines) {
    if (line.startsWith("HELIX ")) mark(line[19]!, +col(line, 22, 25), +col(line, 34, 37), "H");
    if (line.startsWith("SHEET ")) mark(line[21]!, +col(line, 23, 26), +col(line, 34, 37), "E");
  }

  // Centre on the protein, turn it so its long axis (the DNA's, if it holds DNA) points
  // up the screen, and scale it to a radius of about 1. The page spins it around that
  // axis, so a long shape always shows its length. DNA keeps the same scale, so it can
  // run past the protein, as a real strand would.
  const n = residues.length;
  const centre = mean(residues.map((r) => r.at));
  const dist = residues.map((r) => Math.hypot(...r.at.map((v, c) => v - centre[c]!)));
  const scale = 1 / Math.max(...dist);
  const long = entry.dna ? [...dnaP[entry.dna[0]]!, ...dnaP[entry.dna[1]]!] : residues.map((r) => r.at);
  const turn = turnTo(longAxis(long), [0, 1, 0]);
  const place = (v: Vec) => turn(v.map((x, c) => x - centre[c]!) as Vec).map((x) => +(x * scale).toFixed(3));

  // Wobble as a rank from 0 to 1, so one wild value can't flatten the rest. Some old
  // files record no wobble at all; then loops get more than helices and sheets.
  const sortedB = residues.map((r) => r.b).sort((a, b) => a - b);
  const sameB = sortedB[0] === sortedB.at(-1);
  const flex = residues.map((r, i) =>
    sameB ? (ss[i] === "C" ? 0.7 : 0.2) : +(sortedB.indexOf(r.b) / (n - 1)).toFixed(2),
  );

  let dna: { strands: number[][]; rungs: number[] } | undefined;
  if (entry.dna) {
    const [a, b] = entry.dna;
    const strands = [dnaP[a]!, dnaP[b]!].map((ps) => ps.flatMap(place));
    // Base pairs: the strands run in opposite directions, so base i on one pairs with
    // base (shift - i) on the other. Paired bases' sugar carbons (C1') sit about 10.5 Å
    // apart; pick the shift that lines up the most such pairs.
    const one = dnaC1[a]!;
    const two = dnaC1[b]!;
    const paired = (i: number, j: number) =>
      j >= 0 && j < two.length && Math.abs(Math.hypot(...one[i]!.map((v, c) => v - two[j]![c]!)) - 10.5) < 1;
    let bestShift = 0;
    let bestCount = -1;
    for (let shift = 0; shift < one.length + two.length; shift++) {
      const count = one.filter((_, i) => paired(i, shift - i)).length;
      if (count > bestCount) [bestShift, bestCount] = [shift, count];
    }
    const rungs = one.flatMap((p, i) => (paired(i, bestShift - i) ? [...place(p), ...place(two[bestShift - i]!)] : []));
    dna = { strands, rungs };
  }

  console.log(
    `${entry.name.padEnd(26)} ${entry.id}/${entry.chain}  ${n} amino acids,`,
    `${ss.filter((s) => s === "H").length} in helices, ${ss.filter((s) => s === "E").length} in sheets` +
      (dna ? `, DNA with ${dna.rungs.length / 6} base pairs` : ""),
  );

  return {
    id: entry.id,
    name: entry.name,
    about: entry.about,
    wiki: entry.wiki,
    seq: residues.map((r) => r.aa).join(""),
    ss: ss.join(""),
    b: flex,
    ca: residues.flatMap((r) => place(r.at)),
    ...(dna && { dna }),
  };
}

function mean(points: Vec[]): Vec {
  return [0, 1, 2].map((c) => points.reduce((s, p) => s + p[c]!, 0) / points.length) as Vec;
}

// The direction the points spread out along most (the top principal axis), found by
// repeatedly multiplying a guess by their spread matrix.
function longAxis(points: Vec[]): Vec {
  const m = mean(points);
  const spread = [0, 1, 2].map((r) =>
    [0, 1, 2].map((c) => points.reduce((s, p) => s + (p[r]! - m[r]!) * (p[c]! - m[c]!), 0)),
  );
  let v: Vec = [1, 1, 1];
  for (let i = 0; i < 100; i++) {
    const next = spread.map((row) => row[0]! * v[0] + row[1]! * v[1] + row[2]! * v[2]) as Vec;
    const size = Math.hypot(...next);
    v = next.map((x) => x / size) as Vec;
  }
  return v;
}

// A rotation that turns direction `from` onto direction `to` (Rodrigues' formula).
function turnTo(from: Vec, to: Vec): (v: Vec) => Vec {
  const k: Vec = [from[1] * to[2] - from[2] * to[1], from[2] * to[0] - from[0] * to[2], from[0] * to[1] - from[1] * to[0]];
  const sin = Math.hypot(...k);
  const cos = from[0] * to[0] + from[1] * to[1] + from[2] * to[2];
  if (sin < 1e-9) return cos > 0 ? (v) => v : (v) => [v[0], -v[1], -v[2]];
  const u = k.map((x) => x / sin) as Vec;
  return (v) => {
    const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const cross: Vec = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return [0, 1, 2].map((c) => v[c]! * cos + cross[c]! * sin + u[c]! * dot * (1 - cos)) as Vec;
  };
}

const proteins = [];
for (const entry of ENTRIES) proteins.push(await build(entry));
const out = join(import.meta.dir, "..", "public", "proteins.json");
await Bun.write(out, JSON.stringify({ source: "RCSB Protein Data Bank, rcsb.org", proteins }));
console.log(`Wrote ${out}`);
