#!/bin/sh
# 使用 macOS 自带 JavaScriptCore (osascript -l JavaScript) 运行测试，无需安装 Node
cd "$(dirname "$0")/.."
{ cat calc.js tests/calc.test.js; printf '%s' ';var r=__testResult; r.text + (r.fail ? " FAIL" : "")'; } > /tmp/xiaoqian_test.js
out=$(osascript -l JavaScript /tmp/xiaoqian_test.js)
rm -f /tmp/xiaoqian_test.js
echo "$out"
case "$out" in *FAIL*) exit 1;; esac
