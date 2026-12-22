// latexml-oxide binding for the kaobook class, used by the web editions (tools/texcast -W).
// The same as kaobook.cls.ltxml, which LaTeXML reads; change both together.
// Part of TeXCast. LPPL 1.3c or later (see LICENSE).
// kaobook is book with a wide margin: book, plus the margin material as notes and floats that
// tools/web/edition.py lays out in a margin column (sidenotes, margin notes, margin figures and
// tables, the chapter's margin contents). Commands that only change the look of the printed page
// do nothing here.
DeclareOption(|| { });
ProcessOptions();
LoadClass("book");
RequirePackage("graphicx");
RequirePackage("xcolor");
RequirePackage("hyperref");

// margin material
DefConstructor("\\sidenote[]{}", "<ltx:note role='sidenote'>#2</ltx:note>");
DefConstructor("\\marginnote[]{}", "<ltx:note role='margin' class='ltx_marginpar'><ltx:inline-logical-block>#2</ltx:inline-logical-block></ltx:note>");
DefMacro("\\margintoc[]", "\\lx@tc@margintoc");
DefConstructor("\\lx@tc@margintoc", "<ltx:text class='tc-margintoc'>margintoc</ltx:text>");
// margin and wide floats: figure and table themselves, with a class for the margin column. The class
// goes on once the float is open, so everything else about it stays the converter's own.
DefConstructor("\\lx@tc@floatclass{}", |document, class| {
  let float = document.findnode("ancestor-or-self::*[self::ltx:figure or self::ltx:table][1]", document.getElement());
  if defined(float) { document.addClass(float, ToString(class)); }
});
RawTeX(`
\newenvironment{marginfigure}[1][]{\figure\lx@tc@floatclass{tc-margin}}{\endfigure}
\newenvironment{margintable}[1][]{\table\lx@tc@floatclass{tc-margin}}{\endtable}
\newenvironment{widefigure}[1][]{\figure\lx@tc@floatclass{tc-wide}}{\endfigure}
\newenvironment{widetable}[1][]{\table\lx@tc@floatclass{tc-wide}}{\endtable}
`);
DefEnvironment("{fullwidth}", "#body");
DefEnvironment("{widepar}", "#body");

// page layout and look: nothing to do on the web
DefMacro("\\setchapterstyle{}", "");
DefMacro("\\setchapterpreamble[]{}", "");
DefMacro("\\setchapterimage[]{}", "");
DefMacro("\\pagelayout{}", "");
DefMacro("\\setpartpreamble[]{}", "");
DefMacro("\\marginlayout", "");
DefMacro("\\setlength@margin", "");
DefMacro("\\addpart{}", "\\part{#1}");
DefMacro("\\addchap{}", "\\chapter*{#1}");
DefMacro("\\addsec{}", "\\section*{#1}");
DefMacro("\\labpage{}", "");
DefMacro("\\labsec{}", "");
DefMacro("\\labsubsec{}", "");
DefMacro("\\labch{}", "");
