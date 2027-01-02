cd $1/big; [ -s "$3" ] || curl -sSLf --retry 3 -m 60 -o "$3" "$2" 2>/dev/null || echo "$3" >> miss
