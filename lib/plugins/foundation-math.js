// Docsify 4.13 的 Marked 不支持 docsify-katex 2 使用的 extensions 接口。
// 先保护公式，防止 Markdown 把下标和反斜杠解析掉。代码示例保持原样。
(function () {
  function foundationMath(hook, vm) {
    let formulas = [];
    hook.beforeEach(function (markdown) {
      formulas = [];
      if (!window.katex || !/\/0-(?:[1-9]|1[0-3])-/.test(vm.route.path)) return markdown;
      return markdown.replace(
        /```[\s\S]*?```|`[^`\n]*`|\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g,
        function (match, block, inline) {
          if (match[0] !== "$") return match;
          const index = formulas.push({ text: block || inline, displayMode: !!block }) - 1;
          return "MATHPLACEHOLDER" + index + "END";
        },
      );
    });
    hook.afterEach(function (html) {
      return html.replace(/MATHPLACEHOLDER(\d+)END/g, function (match, index) {
        const formula = formulas[index];
        if (!formula) return match;
        return window.katex.renderToString(formula.text.trim(), {
          displayMode: formula.displayMode,
          throwOnError: false,
        });
      });
    });
  }
  window.$docsify.plugins = [foundationMath].concat(window.$docsify.plugins || []);
})();
