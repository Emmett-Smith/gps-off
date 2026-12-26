# bash lostpar.sh <uses> <map> <guesses> <grade> <seeds> <opts> : practice missions 0-21, no idea of the start
P="$6"; [ -z "$P" ] && P="{}"
A=("0,4,8,12,16,20" "1,5,9,13,17,21" "2,6,10,14,18" "3,7,11,15,19"); T=$(mktemp -d /tmp/fbr.XXXX); for s in 0 1 2 3; do node lost.js ${A[$s]} $1 $2 $3 $4 ${5:-1} "$P" > $T/$s & done; wait
echo "$*"; cat $T/* | jq -s -r 'length as $n | "  found and right by the end (<1 km): \(map(select(.endErr<1000))|length)/\($n)   sure but wrong: \(map(select(.endErr>=1000 and .sd<500))|length)   median minutes: \(map(.rightMin//99)|sort|.[$n/2|floor])"'; cat $T/* | jq -r '"\(.i):\(.sureMin)/\(.rightMin)/\(.endErr)"' | sort -n | paste -sd' ' -; rm -r $T
