// Destrava o som da demo dentro do iframe do site. A Godot só chama AudioContext.resume() no quadro seguinte
// ao clique, fora do gesto do usuário; dentro de um iframe, Firefox e Safari recusam isso e o jogo fica mudo.
// Aqui cada contexto de áudio criado pela página é guardado e retomado dentro do próprio gesto (clique,
// toque ou tecla), antes de a Godot ver o evento. Copiado para site/demo por tools/export_web_demo.sh.
(function () {
  var Base = window.AudioContext || window.webkitAudioContext;
  if (!Base) return;
  var all = [];
  function Ctx(opts) {
    var c = new Base(opts);
    all.push(c);
    return c;
  }
  Ctx.prototype = Base.prototype;
  window.AudioContext = Ctx;
  if (window.webkitAudioContext) window.webkitAudioContext = Ctx;
  function unlock() {
    for (var i = 0; i < all.length; i++) {
      if (all[i].state !== "running" && all[i].state !== "closed") all[i].resume();
    }
  }
  ["pointerdown", "mousedown", "touchend", "keydown"].forEach(function (t) {
    window.addEventListener(t, unlock, { capture: true, passive: true });
  });
})();
