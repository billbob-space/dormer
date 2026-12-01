#!/bin/sh
# report.sh <trace file> [tries]: waits for the end of the last scenario, then sums it up
L="$1"; O=$(mktemp); last() { awk '/S\|startup/{b=""} {b=b"\n"$0} END{print b}' "$L"; }
until last | grep -q scenario_done || [ $((n=n+1)) -gt ${2:-100} ]; do sleep 8; done
last > "$O"
echo "OK $(grep -c 'expected OK' "$O") KO $(grep -c 'expected KO' "$O") playbacks $(grep -c 'state playback' "$O") seeks $(grep -cE 'forward [0-9]+' "$O")"
echo slow native calls: $(grep -oE 'native .*' "$O" | awk '{print $2}' | sort | uniq -c); grep -oE 'native .*' "$O" | awk '{print $3,$2}' | sort -n | tail -3
echo longest freezes: $(grep -oE 'freeze [0-9]+' "$O" | awk '{print $2}' | sort -n | tail -4)
grep -oE "S\|details_ready [0-9]+" "$O" | awk '{print $2}' | sort -n | awk '{a[NR]=$1} END{print "details_ready median",a[int((NR+1)/2)],"max",a[NR],"n",NR}'
grep -E 'refus|S.error|failure|KO|scenario_done' "$O"; tail -1 "$O"; rm "$O"
