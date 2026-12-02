import { describe, expect, it } from "vitest";
import { extractGraph } from "../symbols/graph.js";
import { isCrossFileGraphReliable } from "../search/graphReliability.js";

// W22-01 (RepoPulse): refs, imports and calls from the tree for the 8
// grammars that took only calls from it before, and for Kotlin and Swift,
// plus the receiver of a member call where the grammar gives one. Each case
// is one small file per language, checked against the live grammar.

type Case = {
  lang: string;
  path: string;
  src: string;
  imports: string[];
  /** callee -> receiver (null = an unqualified call). */
  calls: Record<string, string | null>;
  /** A name used here and defined elsewhere: must be a ref (cross-file xref). */
  ref: string;
  /** This file's own def: its declaration is not a ref to itself. */
  def: string;
};

const CASES: Case[] = [
  {
    lang: "go",
    path: "main.go",
    src: `package main

import (
	"fmt"
	h "example.com/helper"
)

func Run() {
	fmt.Println(h.Do())
	local(Config{})
}
`,
    imports: ["fmt", "example.com/helper"],
    calls: { Println: "fmt", Do: "h", local: null },
    ref: "Config",
    def: "Run",
  },
  {
    lang: "rust",
    path: "lib.rs",
    src: `use crate::util::helper;
use std::collections::HashMap;

fn run() {
    helper::go();
    let m: HashMap<u8, Config> = HashMap::new();
    m.insert(1);
    local();
}
`,
    imports: ["crate::util::helper", "std::collections::HashMap"],
    calls: { go: "helper", new: "HashMap", insert: "m", local: null },
    ref: "Config",
    def: "run",
  },
  {
    lang: "java",
    path: "S.java",
    src: `package demo;
import java.util.List;
import static org.junit.Assert.assertTrue;
class S {
  void run(Config c) {
    helper.go();
    List.of();
    local();
  }
}
`,
    imports: ["java.util.List", "org.junit.Assert.assertTrue"],
    calls: { go: "helper", of: "List", local: null },
    ref: "Config",
    def: "run",
  },
  {
    lang: "c_sharp",
    path: "S.cs",
    src: `using System.Text;
class S {
  void Run(Config c) {
    helper.Go();
    Local();
  }
}
`,
    imports: ["System.Text"],
    calls: { Go: "helper", Local: null },
    ref: "Config",
    def: "Run",
  },
  {
    lang: "ruby",
    path: "s.rb",
    src: `require 'json'
require_relative './util'
class S
  def run
    helper.go
    local(1)
    Util.parse(Config)
  end
end
`,
    imports: ["json", "./util"],
    calls: { go: "helper", local: null, parse: "Util" },
    ref: "Config",
    def: "run",
  },
  {
    lang: "php",
    path: "s.php",
    src: `<?php
namespace App;
use App\\Util\\Helper;
require_once 'lib.php';
class S {
  function run(Config $c) {
    $this->helper->go();
    Helper::make();
    local();
  }
}
`,
    imports: ["App\\Util\\Helper", "lib.php"],
    calls: { go: null, make: "Helper", local: null },
    ref: "Config",
    def: "run",
  },
  {
    lang: "c",
    path: "s.c",
    src: `#include <stdio.h>
#include "util.h"
int run(struct config *c) {
  printf("x");
  s->go();
  local(c);
  return 0;
}
`,
    imports: ["stdio.h", "util.h"],
    calls: { printf: null, go: "s", local: null },
    ref: "config",
    def: "run",
  },
  {
    lang: "cpp",
    path: "s.cpp",
    src: `#include <vector>
#include "util.hpp"
namespace ns {
int run(Config c) {
  util::go();
  obj.m();
  local();
  return 0;
}
}
`,
    imports: ["vector", "util.hpp"],
    calls: { go: "util", m: "obj", local: null },
    ref: "Config",
    def: "run",
  },
  {
    lang: "kotlin",
    path: "Repo.kt",
    src: `package demo.app

import kotlinx.coroutines.launch
import demo.util.Helper as H

class Repo(private val api: Api) {
    fun load(id: String): Config {
        val x = api.fetch(id)
        Helper.log(x)
        return transform(x)
    }
}
`,
    imports: ["kotlinx.coroutines.launch", "demo.util.Helper"],
    calls: { fetch: "api", log: "Helper", transform: null },
    ref: "Config",
    def: "load",
  },
  {
    lang: "swift",
    path: "Repo.swift",
    src: `import Foundation
import struct MyKit.Thing

class Repo {
    func load(id: String) -> Config {
        let x = api.fetch(id: id)
        Helper.log(x)
        return transform(x)
    }
}
`,
    imports: ["Foundation", "MyKit.Thing"],
    calls: { fetch: "api", log: "Helper", transform: null },
    ref: "Config",
    def: "load",
  },
];

describe("tree-sitter refs, imports and calls for every grammar (W22-01)", () => {
  for (const c of CASES) {
    describe(c.lang, () => {
      it("reads the file with its grammar, and is rated cross-file reliable", async () => {
        const g = await extractGraph(c.src, c.path);
        expect(g.method).toBe("tree-sitter");
        expect(isCrossFileGraphReliable(c.path)).toBe(true);
        expect(g.defs.map((d) => d.symbol)).toContain(c.def);
      });

      it("records imports from the tree", async () => {
        const g = await extractGraph(c.src, c.path);
        expect(g.imports.map((i) => i.toPathOrModule)).toEqual(c.imports);
      });

      it("records calls with the receiver they were made through", async () => {
        const g = await extractGraph(c.src, c.path);
        for (const [callee, receiver] of Object.entries(c.calls)) {
          const call = g.calls.find((x) => x.callee === callee);
          expect(call, `${c.lang} ${callee}`).toBeDefined();
          expect(call!.receiver ?? null, `${c.lang} ${callee}`).toBe(receiver);
        }
      });

      it("records a name defined elsewhere as a ref, and not its own def's name", async () => {
        const g = await extractGraph(c.src, c.path);
        expect(g.refs.map((r) => r.symbol)).toContain(c.ref);
        const def = g.defs.find((d) => d.symbol === c.def)!;
        expect(
          g.refs.some((r) => r.symbol === c.def && r.line === def.startLine),
          `${c.lang}: ${c.def} counted as a ref to itself`,
        ).toBe(false);
      });
    });
  }
});

describe("Kotlin and Swift defs (W22-01)", () => {
  it("Kotlin: classes, interfaces, objects and functions, methods inside", async () => {
    const g = await extractGraph(
      `interface Api { fun fetch(id: String): Item }
class Repo(val api: Api) {
    fun load() = api.fetch("1")
}
object Single { fun go() = Repo(TODO()).load() }
fun top() {}
`,
      "A.kt",
    );
    const by = (s: string) => g.defs.find((d) => d.symbol === s);
    expect(by("Api")?.kind).toBe("interface");
    expect(by("Repo")?.kind).toBe("class");
    expect(by("Single")?.kind).toBe("object");
    expect(by("load")?.kind).toBe("method");
    expect(by("top")?.kind).toBe("function");
    expect(g.calls).toContainEqual(
      expect.objectContaining({ caller: "load", callee: "fetch", receiver: "api" }),
    );
  });

  it("Swift: class, struct, extension, protocol, init and functions", async () => {
    const g = await extractGraph(
      `protocol Api { func fetch(id: String) -> Item }
class Repo {
    init() {}
    func load() {}
}
struct Box { func open() {} }
extension Repo { func extra() {} }
func top() {}
`,
      "A.swift",
    );
    const kinds = Object.fromEntries(g.defs.map((d) => [`${d.symbol}`, d.kind]));
    expect(kinds).toMatchObject({
      Api: "protocol",
      fetch: "method",
      init: "method",
      load: "method",
      Box: "struct",
      open: "method",
      extra: "method",
      top: "function",
    });
    expect(g.defs.filter((d) => d.symbol === "Repo").map((d) => d.kind).sort()).toEqual([
      "class",
      "extension",
    ]);
  });
});
