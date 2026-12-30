#!/bin/bash
set -eu
export JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk/libexec/openjdk.jdk/Contents/Home}
export PATH="$JAVA_HOME/bin:$PATH"
clang++ -std=c++17 -O3 -dynamiclib -I"$JAVA_HOME/include" -I"$JAVA_HOME/include/darwin" Engine.cpp -o out/libtunc.dylib
javac -d out Bridge.java Defs.java Song.java Test.java
java --enable-native-access=ALL-UNNAMED -Djava.library.path=out -cp out app.tunc.Test
mkdir -p out/host
sed '/^import android\./d' Panel.java > out/host/Panel.java
javac -cp out -d out out/host/Panel.java ScreenTest.java
java -Djava.awt.headless=true --enable-native-access=ALL-UNNAMED -Djava.library.path=out -cp out app.tunc.ScreenTest
