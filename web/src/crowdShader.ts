const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

// One ball per cell. Which cells hold a black ball is re-drawn on each cell's own clock.
const FRAGMENT = `precision mediump float;
uniform vec2 size; uniform float cell; uniform float time; uniform vec2 light;

float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 id = floor(px / cell);
  vec2 q = fract(px / cell) - 0.5;
  float clock = time / 5.0 + hash(id) * 9.0;
  float black = step(0.86, hash(id + floor(clock) * 17.0));
  float drop = smoothstep(0.0, 0.12, fract(clock));
  float r = 0.36;
  vec3 wood = vec3(0.115, 0.082, 0.062);
  vec3 col = wood - 0.035 * smoothstep(r + 0.08, r, length(q));
  vec2 b = q + vec2(0.0, (1.0 - drop) * 0.12);
  float d = length(b) / r;
  if (d < 1.0) {
    vec3 n = vec3(b / r, sqrt(1.0 - d * d));
    vec3 l = normalize(vec3((light - px / size) * vec2(1.6, 1.0), 0.7));
    float diffuse = max(dot(n, l), 0.0);
    float shine = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
    vec3 ball = mix(vec3(0.62, 0.56, 0.44), vec3(0.05, 0.04, 0.035), black);
    vec3 lit = ball * (0.2 + 0.8 * diffuse) + shine * mix(0.25, 0.18, black);
    col = mix(col, lit, smoothstep(1.0, 0.94, d) * mix(0.4, 1.0, drop));
  }
  // Quiet the side that carries the headline.
  vec2 uv = px / size;
  float quiet = size.x > size.y ? smoothstep(0.62, 0.3, uv.x) : smoothstep(0.75, 0.3, uv.y);
  gl_FragColor = vec4(mix(col, wood, quiet * 0.82), 1.0);
}`;

/** Draws until disposed. Returns the disposer. Without WebGL the CSS background stays. */
export function startCrowd(canvas: HTMLCanvasElement): () => void {
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  if (!gl) return () => {};
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [size, cell, time, light] = [at("size"), at("cell"), at("time"), at("light")];

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = { x: 0.75, y: 0.1 };
  const current = { ...target };
  let frame = 0;
  let last = 0;
  let visible = true;

  const draw = (now: number) => {
    current.x += (target.x - current.x) * 0.06;
    current.y += (target.y - current.y) * 0.06;
    gl.uniform1f(time, still ? 2 : now / 1000);
    gl.uniform2f(light, current.x, current.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Half rate is enough for something this slow.
    if (now - last < 32) return;
    last = now;
    draw(now);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (visible && !still) frame = requestAnimationFrame(loop);
  };
  const resize = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform1f(cell, 68 * ratio);
    draw(performance.now());
  });
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    run();
  });
  const point = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    target.x = (event.clientX - box.left) / box.width;
    target.y = (event.clientY - box.top) / box.height;
  };
  resize.observe(canvas);
  seen.observe(canvas);
  if (!still) addEventListener("pointermove", point, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    seen.disconnect();
    removeEventListener("pointermove", point);
  };
}
