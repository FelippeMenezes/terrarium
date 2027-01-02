import { PROJECT } from '../webgl/gl.ts';
import { UNIFORM_SLEEVE, WAISTBAND } from './garments.ts';
import { MATERIALS as M, POSITION_SCALE } from './modelFormat.ts';
import { FIGURES, HEAD_SCALE } from './poses/index.ts';
import { BONES, boneIndex, TEETH_SMILE } from './skeleton.ts';
import { CHARTS, CUFF, LIMB, LOOSE_MAX, REGIONS } from './skinLayout.ts';

// Os dois programas que a placa de vídeo roda para desenhar um Red, escritos em GLSL, a linguagem dela.
// O primeiro (VERTEX) roda para cada ponto da malha e diz onde ele cai na tela: segue os ossos, engorda onde há roupa e
// amassa o cabelo sob a touca. O segundo (FRAGMENT) roda para cada pixel e diz a cor: pele, roupa, cabelo, rosto e luz.

/** Número com ponto, como o shader exige. */
const float = (value: number) => value.toFixed(3);

/**
 * O corpo da grávida, a partir de silhuetas de perfil. É a malha de sempre, moldada sobre uma bola: serve a todos os corpos e
 * roupas, sem modelo novo. A cintura não engorda: é o que a diferencia de uma barriga de gordura.
 * `belly`: a bola. O meio dela (`y` e `z`) fica dentro do corpo, baixo; ela sobe devagar até os seios (`above`) e fecha
 * depressa embaixo (`below`). `bust`: os seios, um pouco maiores. `back`: a lombar, mais funda.
 */
const HIP = FIGURES['female-slim'].hipY;
const PREGNANT = {
  belly: { y: HIP + 3.9, z: 1.6, wide: 5.2, above: 6.8, below: 5.4, out: 8.5 },
  bust: { y: HIP + 11, x: 2.1, size: 2.3, out: 1.5 },
  back: { y: HIP + 4.8, tall: 3.6, deep: 0.8 },
};

/** Onde cada ponto da malha cai na tela. */
export const RESIDENT_VERTEX = `
  attribute vec3 aPoint;
  attribute vec2 aBones;
  attribute vec3 aNormal;
  attribute vec4 aSurface;  // peso do 1º osso, luz nas dobras, material e parte do corpo
  attribute float aLoose;   // quanto um pano largo se afasta deste ponto
  attribute vec2 aSkin;     // lugar na skin
  uniform vec4 uBones[${BONES.length * 3}];
  uniform vec4 uPlace;      // x, y e profundidade dos pés; escala
  uniform vec2 uTurn;       // cosseno e seno do giro
  uniform float uInflate;   // engorda, para o contorno
  uniform vec4 uTop;        // camisa: folga, fim da manga e barra; 0 = sem camisa
  uniform float uBelly;     // 1 = grávida
  uniform vec2 uBottom;     // calça: folga e fim da perna
  uniform float uUniform;   // 1 = veste o Uniforme
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSurface;    // luz nas dobras, material, x no mapa
  ${PROJECT}
  vec3 follow(float bone, vec4 p) {
    int i = int(bone + .5) * 3;
    return vec3(dot(uBones[i], p), dot(uBones[i + 1], p), dot(uBones[i + 2], p));
  }
  vec3 turn(vec3 p) { return vec3(uTurn.x * p.x + uTurn.y * p.z, p.y, uTurn.x * p.z - uTurn.y * p.x); }
  varying vec2 vSkin;
  /** Barra dobrada: um rolinho de pano, dada a distância até o fim da roupa. */
  float cuff(float d) {
    float k = (d - ${float(CUFF.height / 2)}) / ${float(CUFF.height / 2 + 0.05)};
    return sqrt(max(0., 1. - k * k * k * k));
  }
  /** O mesmo para o Uniforme, que é justo: quase a pele, com a gola e o punho um pouco mais grossos. */
  float snug() {
    float part = aSurface.w;
    if (uUniform < .5 || part < .5) return 0.;
    float close = .1 + aLoose * ${float(LOOSE_MAX * 0.14)};
    if (part < ${REGIONS.torso}.5) {
      float y = mix(${float(CHARTS.torso.top)}, ${float(CHARTS.torso.bottom)}, aSkin.y);
      return close * smoothstep(18.6, 15., y) + .3 * smoothstep(15.6, 16.6, y) * smoothstep(18.6, 17.8, y);
    }
    if (part < ${REGIONS.arm}.5) {
      float t = mix(${float(CHARTS.arm.top)}, ${float(CHARTS.arm.bottom)}, aSkin.y);
      return t > ${float(UNIFORM_SLEEVE)} ? 0. : close + .25 * cuff((${float(UNIFORM_SLEEVE)} - t) * ${float(LIMB.arm)});
    }
    // No tornozelo, rente à pele: senão, furaria o calcanhar do calçado
    return close * smoothstep(.95, .8, mix(${float(CHARTS.leg.top)}, ${float(CHARTS.leg.bottom)}, aSkin.y));
  }
  /** Quanto a roupa engorda o corpo neste ponto: é o que dá volume a uma skin. */
  float cloth() {
    float part = aSurface.w;
    if (part < .5) return 0.;
    float loose = aLoose * ${float(LOOSE_MAX)};
    if (part < ${REGIONS.torso}.5) {
      float y = mix(${float(CHARTS.torso.top)}, ${float(CHARTS.torso.bottom)}, aSkin.y);
      // Perto da gola, o pano encosta.
      if (y > -uTop.z && uTop.w > .5) return (.18 + loose * uTop.x) * smoothstep(18., 13., y) + .22 * cuff(y + uTop.z);
      return y < ${float(WAISTBAND)} && uBottom.y > 0. ? .3 : 0.;
    }
    if (part < ${REGIONS.arm}.5) {
      float t = mix(${float(CHARTS.arm.top)}, ${float(CHARTS.arm.bottom)}, aSkin.y);
      if (t > uTop.y) return 0.;
      return .12 + loose * uTop.x + ${float(CUFF.thick)} * cuff((uTop.y - t) * ${float(LIMB.arm)});
    }
    float t = mix(${float(CHARTS.leg.top)}, ${float(CHARTS.leg.bottom)}, aSkin.y);
    if (t > uBottom.y) return 0.;
    return .12 + loose * uBottom.x * smoothstep(-.02, .15, t) + ${float(CUFF.thick)} * cuff((uBottom.y - t) * ${float(LIMB.leg)});
  }
  void main() {
    vLocal = aPoint / ${POSITION_SCALE}.;
    vSkin = aSkin;
    float weight = aSurface.x / 255.;
    vec3 body = vLocal + aNormal * max(snug(), cloth()), out_ = aNormal;
    float under = 0., push = 0.;
    if (uBelly > 0. && aSurface.w > .5 && aSurface.w < ${REGIONS.torso}.5) {
      float rise = body.y - ${float(PREGNANT.belly.y)};
      vec3 size = vec3(${float(PREGNANT.belly.wide)}, rise > 0. ? ${float(PREGNANT.belly.above)} : ${float(PREGNANT.belly.below)}, ${float(PREGNANT.belly.out)});
      vec2 off = vec2(body.x, rise) / size.xy;
      float ahead = smoothstep(-1., 1.5, body.z);
      vec2 cup = vec2(abs(body.x) - ${float(PREGNANT.bust.x)}, body.y - ${float(PREGNANT.bust.y)}) / ${float(PREGNANT.bust.size)};
      float skin = body.z + ${float(PREGNANT.bust.out)} * exp(-dot(cup, cup)) * ahead;
      // A bola e a pele se fundem como massinha: vale a que está mais à frente, com a emenda arredondada
      float ball = ${float(PREGNANT.belly.z)} + size.z * sqrt(max(0., 1. - dot(off, off))), apart = ball - skin;
      float blend = max(0., 1. - abs(apart) / 2.6);
      float arch = (body.y - ${float(PREGNANT.back.y)}) / ${float(PREGNANT.back.tall)};
      push = ahead * (max(ball, skin) + blend * blend * .65 - body.z)
        + ${float(PREGNANT.back.deep)} * exp(-arch * arch) * smoothstep(0., -2., body.z);
      // Onde aparece a bola, a luz segue a curva dela
      vec3 curve = normalize(vec3(off / size.xy, max(.02, ball - ${float(PREGNANT.belly.z)}) / (size.z * size.z)));
      out_ = normalize(mix(aNormal, curve, ahead * smoothstep(-1.3, 1.3, apart)));
      // Sombra embaixo da barriga: de frente, é ela que mostra o volume
      under = .3 * ahead * smoothstep(.4, .95, -off.y) * smoothstep(-1.5, -1., off.y) * smoothstep(1.1, .3, abs(off.x));
    }
    vec4 rest = vec4(body, 1.), normal = vec4(out_, 0.);
    vec3 p = mix(follow(aBones.y, rest), follow(aBones.x, rest), weight);
    // A barriga inteira avança com a cintura: se cada parte seguisse o seu osso, ela se amassaria ao se curvar
    p += follow(${float(boneIndex('spine'))}, vec4(0., 0., push, 0.));
    vNormal = turn(mix(follow(aBones.y, normal), follow(aBones.x, normal), weight));
    p = turn(p) + normalize(vNormal + 1e-4) * uInflate;
    vec3 at = uPlace.xyz + vec3(p.x, -p.y, -p.z) * uPlace.w;
    vSurface = vec3(aSurface.y / 255. * (1. - under), aSurface.z, at.x);
    gl_Position = project(at, at.z);
  }`;

// O rosto é pintado aqui: olhos e boca se mexem sem precisar de malha nem de textura. As medidas são
// as da régua do rosto (HEAD_SCALE), em que a cabeça tem uns 10 de raio.
export const RESIDENT_FRAGMENT = `
  precision mediump float;
  uniform vec3 uSkin, uHair, uHairTips, uCloth;
  uniform sampler2D uTopSkin, uBottomSkin, uBaseSkin;  // uBaseSkin: o Uniforme, por baixo das outras
  uniform vec3 uTopColor, uBottomColor, uBaseColor;
  uniform vec3 uIris[2];       // cor do olho: no alto, na sombra da pálpebra, e embaixo, onde bate a luz
  uniform float uFemale;
  uniform float uFace[5];      // olho aberto, sorriso, boca aberta, olhar x e y
  uniform vec3 uLight[7];      // ver roomLights.ts
  uniform vec4 uPlain;         // cor única (contorno e silhueta) quando a opacidade é > 0
  uniform vec2 uStrip;         // meio e meia largura da faixa em que aparece
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSurface;
  varying vec2 vSkin;

  bool is(float id) { return abs(vSurface.y - id) < .5; }
  /** 1 dentro da forma e 0 fora, com a borda macia. */
  float inside(float d) { return smoothstep(.09, -.09, d); }

  /** Cor do rosto. "skin" diz quanto ainda é pele. */
  vec3 face(vec3 q, out float skin, inout float gloss) {
    skin = 1.;
    float front = smoothstep(3., 6.5, q.z);
    // Bochechas, nariz e orelhas coradas
    vec2 cheek = vec2(abs(q.x) - 5.6, (q.y + 3.) * 1.15);
    float blush = front * .34 * exp(-dot(cheek, cheek) * .16)
      + .42 * smoothstep(2.3, .5, length(q - vec3(0, -2.2, 10.6))) + .3 * smoothstep(9.2, 10.6, abs(q.x));
    vec3 color = uSkin * mix(vec3(1), vec3(1.02, .7, .64), blush);
    if (front < .5) return color;

    // Olho: um oval alto, quase todo tomado pela íris
    vec2 e = vec2(abs(q.x) - 3.55, q.y - .35);
    float open = uFace[0];
    float top = mix(-1.4, 1.95, open) - .13 * e.x * e.x;
    float low = -1.68 + .1 * e.x * e.x;
    float oval = (length(e / vec2(1.42, 1.88)) - 1.) * 1.6;
    float ball = max(oval, max(e.y - top, low - e.y));
    // Vinco da pálpebra e sombra em volta
    color *= 1. - .16 * smoothstep(1., 0., abs(oval - .3)) * step(0., e.y) * open;
    if (open > .15) {
      vec2 g = vec2(e.x * sign(q.x) - uFace[3] * .4, e.y - .02 - uFace[4] * .5);
      // O olhar converge um pouco: os dois olham para o mesmo lugar.
      g.x += sign(q.x) * .16;
      float iris = length(g / vec2(1.2, 1.55));
      vec3 inner = mix(uIris[0], uIris[1], smoothstep(-.2, -1.1, g.y) * smoothstep(1., .75, iris));
      inner = mix(vec3(.93, .91, .89), inner, inside((iris - 1.) * 1.2));
      inner = mix(inner, vec3(.012), inside((length(g) - .58)));
      inner *= mix(.55, 1., smoothstep(0., .8, top - e.y));
      inner = mix(inner, vec3(1), inside(length(g - vec2(-.4, .66)) - .27));
      inner = mix(inner, vec3(.75), .7 * inside(length(g - vec2(.45, -.68)) - .16));
      float eye = inside(ball);
      color = mix(color, inner, eye);
      skin -= eye;
    }
    // Cílios: a linha da pálpebra, que engrossa para fora
    float rim = max(abs(e.y - min(top, 1.88 * sqrt(max(0., 1. - e.x * e.x / 2.1)))) - .16 - .1 * uFemale - .05 * e.x, abs(e.x) - 1.42 - .2 * uFemale);
    float lash = inside(rim);
    if (uFemale > .5) {
      // Duas pontas viradas para fora
      vec2 c = e - vec2(1.25, mix(-1.6, .85, open));
      lash = max(lash, inside(max(abs(c.y - c.x * .55) - .2 + c.x * .16, abs(c.x - .45) - .55)));
    }
    color = mix(color, vec3(.09, .05, .04), lash);
    skin *= 1. - lash;

    // Boca: um traço, que se abre
    float smile = uFace[1], wide = 2.1 + .5 * max(smile, 0.);
    float curve = q.y + 5.35 - smile * (q.x * q.x * .1 - .28);
    float mouth = inside(max(abs(curve) - .14 * (1.3 - abs(q.x) / wide), abs(q.x) - wide));
    if (uFace[2] > .05) {
      vec2 o = vec2(q.x / (1.5 + .5 * max(smile, 0.)), (curve + uFace[2] * .7) / (.25 + uFace[2] * 1.15));
      float hole = inside(length(o) - 1.);
      vec3 inner = o.y < -.3 ? vec3(.78, .3, .28) : vec3(.25, .05, .05);
      // Quem ri mostra a fileira de dentes inteira.
      if (o.y > (smile > ${float(TEETH_SMILE)} ? .05 : .45) && smile > .3) inner = vec3(.96, .94, .9);
      color = mix(color, inner, hole);
      skin *= 1. - hole;
    } else {
      // Lábio de baixo, mais rosado, e a sombra dele
      color *= mix(vec3(1), mix(vec3(.96, .82, .78), vec3(.95, .66, .64), uFemale), inside(max(abs(curve + .55) - .4 + q.x * q.x * .1, -curve - 1.1)));
      color = mix(color, uSkin * vec3(.42, .26, .24), mouth);
    }
    gloss = mix(gloss, .12, 1. - skin);
    return color;
  }

  /** Tinge o cinza da skin: 0,5 é a cor pura; abaixo, sombra; acima, a caminho do branco. */
  vec3 dyed(vec4 skin, vec3 tint) {
    float gray = skin.r / max(skin.a, .01);
    return gray < .5 ? tint * gray * 2. : mix(tint, vec3(1), gray * 2. - 1.);
  }

  void main() {
    if (abs(vSurface.z - uStrip.x) > uStrip.y) discard;
    if (uPlain.a > 0.) { gl_FragColor = uPlain; return; }

    vec3 color = vec3(1);
    float gloss = .05, skin = 0.;
    if (is(${M.FACE}.)) {
      gloss = .1;
      color = face(vLocal / ${float(HEAD_SCALE)}, skin, gloss);
    } else if (is(${M.SKIN}.)) {
      vec4 base = texture2D(uBaseSkin, vSkin), lower = texture2D(uBottomSkin, vSkin), upper = texture2D(uTopSkin, vSkin);
      color = mix(uSkin, dyed(base, uBaseColor), base.a);
      color = mix(color, dyed(lower, uBottomColor), lower.a);
      color = mix(color, dyed(upper, uTopColor), upper.a);
      skin = 1. - max(base.a, max(lower.a, upper.a));
      gloss = mix(.025, .1, skin);
    } else if (is(${M.HAIR}.)) {
      gloss = .2;
      // As dobras entre as mechas escurecem, e as pontas pegam mais luz.
      // No cabelo, o lugar na skin guarda outra coisa: o quanto este ponto já tem a cor das pontas.
      color = mix(uHair, uHairTips, vSkin.x) * mix(vec3(.72, .56, .5), vec3(1.1), smoothstep(.45, .95, vSurface.x));
    } else if (is(${M.CLOTH}.)) { color = uCloth; gloss = .14; }
    else if (is(${M.SOLE}.)) color = vec3(.93, .91, .87);
    else if (is(${M.BREAD}.)) { gloss = .3; color = vec3(.89, .68, .4); }
    else if (is(${M.METAL}.)) { gloss = .8; color = vec3(.6, .62, .66); }
    else if (is(${M.DARK}.)) { gloss = .85; color = vec3(.075, .05, .055); }
    else if (is(${M.LEAF}.)) color = vec3(.48, .77, .31);
    else color = vec3(.5, .31, .22);

    // A luz da sala, mais uma luz suave de quem olha pelo vidro, para o rosto se ler bem.
    vec3 n = normalize(vNormal);
    float ao = vSurface.x;
    // Na pele a passagem para a sombra é avermelhada, como em pele de verdade.
    vec3 wrap = mix(vec3(.2), vec3(.55, .27, .2), skin);
    vec3 light = uLight[0] * (.75 + .25 * n.y) * ao * 1.15;
    vec3 shine = vec3(0);
    for (int i = 0; i < 3; i++) {
      vec3 to = uLight[1 + i * 2], tint = uLight[2 + i * 2];
      light += tint * max((vec3(dot(n, to)) + wrap) / (1. + wrap), 0.) * mix(.6, 1., ao) * 1.5;
      float s = max(dot(n, normalize(to + vec3(0, 0, 1.))), 0.);
      shine += tint * gloss * pow(s, mix(14., 90., gloss * gloss));
    }
    light += vec3(.42, .4, .38) * max(dot(n, normalize(vec3(-.35, .5, .8))), 0.) * ao;
    if (is(${M.HAIR}.)) {
      // Fios brilham em uma faixa que dá a volta na cabeça, e não em um ponto.
      vec3 strand = normalize(vec3(0, 1, 0) - n * n.y + 1e-3);
      float along = dot(strand, normalize(vec3(-.18, .35, 1.)));
      shine += light * .2 * pow(max(1. - along * along, 0.), 24.) * ao;
    }
    float rim = pow(1. - max(n.z, 0.), 3.) * max(n.y + .4, 0.) * ao;
    shine += (uLight[0] + uLight[6]) * rim * .5;

    vec3 tone = pow(min(light, 1.), vec3(1. / 2.2));
    // Pele na sombra fica mais quente, e não cinza.
    color *= mix(vec3(1), mix(vec3(1., .82, .74), vec3(1), smoothstep(.45, .95, tone.g)), skin);
    gl_FragColor = vec4(mix(color * tone, vec3(1), clamp(shine * .8, 0., 1.)), 1.);
  }`;
