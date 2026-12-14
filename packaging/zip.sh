#!/bin/bash
set -eu
cd work
ditto -c -k --keepParent 'Drama Cut.app' ../release/Drama-Cut-Mac-arm64.zip &
macpid=$!
cd Windows
zip -q -1 -r ../../release/Drama-Cut-Win-x64.zip . -x '*.DS_Store'
wait "$macpid"
