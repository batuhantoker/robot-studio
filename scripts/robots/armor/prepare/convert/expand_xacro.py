"""Expands a xacro file to URDF without ROS: $(find pkg) resolves through a given package map.

usage: expand_xacro.py job.json   (job: {"input", "output", "args": {}, "packages": {name: dir}})
Prints the files that the robot comes from, as a JSON list.
"""
import json
import os
import sys
from xml.dom import minidom

import xacro
from xacro import substitution_args as subst

DEFINITIONS = {"xacro:macro", "xacro:property", "xacro:arg", "xacro:include"}


def only_defines(path):
    nodes = minidom.parse(path).documentElement.childNodes
    return all(n.tagName in DEFINITIONS for n in nodes if n.nodeType == n.ELEMENT_NODE)


def watch_macros():
    """The files that define macros, and those whose macros are called, filled in while xacro runs."""
    defining, called = set(), set()
    grab, resolve = xacro.grab_macro, xacro.resolve_macro

    def grab_macro(elt, macros):
        defining.add(xacro.filestack[-1])
        return grab(elt, macros)

    def resolve_macro(*args):
        found = resolve(*args)
        called.add(found[2].history[-1][-1])
        return found

    xacro.grab_macro, xacro.resolve_macro = grab_macro, resolve_macro
    return defining, called


def main():
    with open(sys.argv[1]) as f:
        job = json.load(f)
    packages = job["packages"]

    def find(pkg):
        if pkg not in packages:
            # Often only referenced by simulator plugin parameters; a real include of it still fails loudly.
            print(f"warning: package {pkg} is not in the checkout", file=sys.stderr)
            return f"/missing-package/{pkg}"
        return packages[pkg]

    # xacro captures _eval_find in a dict at import time, so patch both.
    subst._eval_find = find
    subst._eval_dict["find"] = find
    defining, called = watch_macros()
    doc = xacro.process_file(job["input"], mappings=job.get("args") or {})
    with open(job["output"], "w") as f:
        f.write(doc.toprettyxml(indent="  "))
    # A library of macros that nobody calls leaves nothing in the robot.
    files = [f for f in dict.fromkeys([job["input"], *xacro.all_includes])
             if f in called or f not in defining or not only_defines(f)]
    print(json.dumps([os.path.normpath(f) for f in files]))


if __name__ == "__main__":
    main()
