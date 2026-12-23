// Finishing pass over the rendered picture: wide-angle curve, colour fringing,
// blocky colour compression and a cold grade.
const CURVE = 0.07

const VERTEX = `
attribute vec2 corner;
varying vec2 point;
void main() {
  point = corner;
  gl_Position = vec4(corner, 0.0, 1.0);
}`

const FRAGMENT = `
precision highp float;
uniform sampler2D picture;
uniform vec2 blocks;
varying vec2 point;
const vec3 LUMA = vec3(0.299, 0.587, 0.114);

void main() {
  float r2 = dot(point, point);
  vec2 curved = point * (1.0 + ${CURVE.toFixed(3)} * r2) / (1.0 + 2.0 * ${CURVE.toFixed(3)});
  vec2 uv = curved * 0.5 + 0.5;

  // Fringing grows toward the edges, so a face near the middle stays clean.
  vec2 fringe = curved * r2 * 0.0025;
  vec3 color = vec3(
    texture2D(picture, uv + fringe).r,
    texture2D(picture, uv).g,
    texture2D(picture, uv - fringe).b
  );

  // Like real video compression: sharp brightness, blocky colour.
  vec2 cell = floor(uv * blocks);
  vec3 block = texture2D(picture, (cell + 0.5) / blocks).rgb;
  float light = dot(color, LUMA);
  color = light + mix(color - light, block - dot(block, LUMA), 0.6);
  color += (fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.025;

  color = mix(vec3(dot(color, LUMA)), color, 0.42);
  color = clamp((color - 0.05) / 0.93, 0.0, 1.0);
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.35);
  gl_FragColor = vec4(color * vec3(0.84, 0.97, 1.07), 1.0);
}`

// Where the curve moves a picture point. Coordinates run from -1 to 1 on both axes.
function curvePoint(x, y) {
  const target = Math.hypot(x, y) * (1 + 2 * CURVE)
  if (target === 0) return [0, 0]
  let radius = target
  for (let i = 0; i < 4; i += 1) {
    radius -= (radius + CURVE * radius ** 3 - target) / (1 + 3 * CURVE * radius ** 2)
  }
  const scale = (radius / target) * (1 + 2 * CURVE)
  return [x * scale, y * scale]
}

export function createLens(canvas) {
  const gl = canvas.getContext('webgl')

  if (!gl) {
    const ctx = canvas.getContext('2d')
    return {
      draw(source) {
        canvas.width = source.width
        canvas.height = source.height
        ctx.drawImage(source, 0, 0)
      },
      clear: () => ctx.clearRect(0, 0, canvas.width, canvas.height),
      project: (x, y) => [x, y],
    }
  }

  let blocks = null

  function setup() {
    const program = gl.createProgram()
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    blocks = gl.getUniformLocation(program, 'blocks')

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const corner = gl.getAttribLocation(program, 'corner')
    gl.enableVertexAttribArray(corner)
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  }

  setup()
  // Browsers can drop a graphics context at any time; rebuild when it comes back.
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault())
  canvas.addEventListener('webglcontextrestored', setup)

  return {
    draw(source) {
      if (canvas.width !== source.width || canvas.height !== source.height) {
        canvas.width = source.width
        canvas.height = source.height
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(blocks, 120, Math.round((120 * canvas.height) / canvas.width))
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    clear() {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    project: curvePoint,
  }
}
