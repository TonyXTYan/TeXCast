-- l3build configuration for TeXCast.
-- Regression tests: `l3build check`. Save a new reference log: `l3build save <name>`.
module = "texcast"

sourcefiledir  = "tex"
sourcefiles    = {"*.sty", "*.tex"}
installfiles   = {"*.sty", "*.tex"}
unpackfiles    = {}
typesetfiles   = {}

testfiledir    = "testfiles"
checkengines   = {"luatex"}
stdengine      = "luatex"
checkformat    = "latex"
checkruns      = 2
