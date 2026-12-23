// latexml-oxide binding for TeXCast, used by the web editions (tools/texcast -W).
// The same as texcast.sty.ltxml, which LaTeXML reads; change both together.
// Part of TeXCast. LPPL 1.3c or later (see LICENSE).
// A document's figures come from its figure deck, so here \tcSlide{name} leaves a mark that
// tools/web/edition.py replaces with the figure: the deck's still and its live player.
DeclareOption(|| { });
ProcessOptions();
RequirePackage("graphicx");

DefConstructor("\\tcSlide{}", "<ltx:text class='tc-slide'>#1</ltx:text>", #{ enterHorizontal: true });
DefMacro("\\tcSlideRef{}", "?");
DefMacro("\\tcDeckLink{}{}", "#2");
DefMacro("\\tcNote{}", "");
DefMacro("\\tcSetTransition{}", "");
DefMacro("\\tcDefineRole{}{}", "");
DefMacro("\\tcDefineRegion{}{}{}{}{}", "");
DefMacro("\\tcPart{}", "");
DefMacro("\\tcUseScript{}", "");
