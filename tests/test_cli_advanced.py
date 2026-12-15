"""Tests for the four advanced subjects in the Python terminal CLI.

Run from the repo root:  python -m pytest tests/test_cli_advanced.py
"""

import math
import os
import random
import sys
from itertools import combinations as pairs

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

import input_processing  # noqa: E402
import main  # noqa: E402
import main_menu  # noqa: E402
import op_menu  # noqa: E402
import problem_generator  # noqa: E402

OPS = ('comb', 'disc', 'dgeo', 'cplx', 'nfnd')
TIERS = (1, 2, 3)
SEEDS = range(150)


def specs(op, tier, seeds=SEEDS):
    for seed in seeds:
        yield problem_generator.make_spec(op, tier, random.Random(seed * 1009 + tier))


def given(spec):
    """Source numbers, under 'given' (contract) or 'params' (alias)."""
    values = spec.get('given', spec.get('params'))
    assert values is not None, spec
    return tuple(values)


def answer(op, spec):
    return input_processing.calculate_answer(0, 0, op, kind=spec['kind'], params=given(spec))


def graphical(degrees):
    """Erdos-Gallai: can a simple graph have exactly these degrees?"""
    d = sorted(degrees, reverse=True)
    if sum(d) % 2:
        return False
    for k in range(1, len(d) + 1):
        if sum(d[:k]) > k * (k - 1) + sum(min(x, k) for x in d[k:]):
            return False
    return True


# --------------------------------------------------------------------------- #
# Shape of make_spec and the answer flow
# --------------------------------------------------------------------------- #

@pytest.mark.parametrize('op', OPS)
@pytest.mark.parametrize('tier', TIERS)
def test_spec_is_well_formed_with_integer_answer(op, tier):
    for spec in specs(op, tier):
        assert isinstance(spec['prompt'], str) and spec['prompt'].strip()
        assert isinstance(spec['kind'], str) and spec['kind']
        assert all(isinstance(v, int) for v in given(spec)), spec
        ans = answer(op, spec)
        assert isinstance(ans, int) and not isinstance(ans, bool), (spec, ans)
        assert abs(ans) < 10 ** 7
        if 'answer' in spec:
            assert spec['answer'] == ans, spec


@pytest.mark.parametrize('op', OPS)
def test_make_spec_is_deterministic_for_a_seeded_rng(op):
    for tier in TIERS:
        a = problem_generator.make_spec(op, tier, random.Random(42))
        b = problem_generator.make_spec(op, tier, random.Random(42))
        assert a == b


@pytest.mark.parametrize('op', OPS)
def test_tiers_use_different_question_kinds(op):
    kinds = {tier: {s['kind'] for s in specs(op, tier)} for tier in TIERS}
    for tier in TIERS:
        assert kinds[tier], (op, tier)
    assert kinds[1].isdisjoint(kinds[3]), (op, kinds)


@pytest.mark.parametrize('op', OPS)
def test_each_tier_has_prompt_variety(op):
    for tier in TIERS:
        prompts = {s['prompt'] for s in specs(op, tier, range(60))}
        assert len(prompts) >= 8, (op, tier, len(prompts))


def test_class_wrapper_matches_module_function():
    game = main.MathBlitz()
    gen = problem_generator.ProblemGenerator(game, 'comb')
    assert gen.make_spec(2, random.Random(7)) == problem_generator.make_spec('comb', 2, random.Random(7))


@pytest.mark.parametrize('bad', [('nope', 1), ('comb', 0), ('comb', 4)])
def test_bad_op_or_tier_raises_value_error(bad):
    with pytest.raises(ValueError):
        problem_generator.make_spec(*bad, random.Random(0))


def test_arithmetic_calculate_answer_is_unchanged():
    assert input_processing.calculate_answer(7, 5, 'add') == 12
    assert input_processing.calculate_answer(7, 5, 'sub') == 2
    assert input_processing.calculate_answer(7, 5, 'mult') == 35


# --------------------------------------------------------------------------- #
# Independent math checks, recomputed from the source numbers
# --------------------------------------------------------------------------- #

def test_combinatorics_answers():
    seen = set()
    for tier in TIERS:
        for spec in specs('comb', tier):
            k, g, ans = spec['kind'], given(spec), answer('comb', spec)
            seen.add(k)
            if k == 'fact':
                assert ans == math.factorial(g[0])
            elif k == 'npr':
                assert ans == math.perm(g[0], g[1])
            elif k == 'ncr':
                assert g[1] <= g[0] and ans == math.comb(g[0], g[1])
            elif k == 'pigeon':
                at_least, holes = g
                assert -(-ans // holes) >= at_least  # ans pigeons force a full hole
                assert -(-(ans - 1) // holes) < at_least  # one fewer does not
            else:
                pytest.fail(f'unchecked kind {k}')
    assert seen == {'fact', 'npr', 'ncr', 'pigeon'}


def test_discrete_math_answers():
    for tier in TIERS:
        for spec in specs('disc', tier):
            k, g, ans = spec['kind'], given(spec), answer('disc', spec)
            if k == 'union':
                assert g[2] <= min(g[0], g[1]) and ans == g[0] + g[1] - g[2]
            elif k == 'diff':
                assert g[1] <= g[0] and ans == g[0] - g[1]
            elif k == 'power':
                assert ans == 2 ** g[0]
            elif k == 'complete':
                assert ans == len(list(pairs(range(g[0]), 2)))
            elif k == 'handshake':
                assert graphical(g), f'degrees {g} are not a simple graph: {spec["prompt"]}'
                assert ans * 2 == sum(g)
            elif k in ('modsum', 'modprod'):
                assert g[2] >= 2
                assert ans == ((g[0] + g[1]) if k == 'modsum' else (g[0] * g[1])) % g[2]
            elif k == 'band':
                assert ans == int(bool(g[0]) and bool(g[1]))
            elif k == 'bor':
                assert ans == int(bool(g[0]) or bool(g[1]))
            elif k == 'bnot':
                assert ans == int(not g[0])
            else:
                pytest.fail(f'unchecked kind {k}')


def test_differential_geometry_answers():
    for tier in TIERS:
        for spec in specs('dgeo', tier):
            k, g, ans = spec['kind'], given(spec), answer('dgeo', spec)
            if k == 'ratio':
                assert ans * g[0] == g[1]  # kappa = 1/r
            elif k == 'radius':
                assert ans == g[0]
            elif k == 'speed':
                assert ans * ans == g[0] ** 2 + g[1] ** 2
            elif k == 'normal':
                assert g[0] ** 2 + g[1] ** 2 > 0, f'zero tangent: {spec["prompt"]}'
                assert ans == -g[1]  # (a, b) rotated CCW is (-b, a)
            elif k == 'deriv':
                kappa, nx, ny = g
                assert nx * nx + ny * ny == 1, f'N=({nx},{ny}) is not a unit normal'
                assert ans == kappa * ny
            elif k in ('torsion', 'dot'):
                assert ans == 0
            elif k == 'unit':
                assert ans == 1
            elif k == 'frame':
                assert ans == 2
            else:
                pytest.fail(f'unchecked kind {k}')


def test_complex_analysis_answers():
    for tier in TIERS:
        for spec in specs('cplx', tier):
            k, g, ans = spec['kind'], given(spec), answer('cplx', spec)
            if k in ('sumre', 'sumim', 'prodre', 'prodim'):
                z, w = complex(g[0], g[1]), complex(g[2], g[3])
                value = z + w if k.startswith('sum') else z * w
                assert ans == int(value.real if k.endswith('re') else value.imag)
            elif k == 'conj':
                assert ans == int(complex(g[0], g[1]).conjugate().imag)
            elif k == 'modulus':
                assert ans == abs(complex(g[0], g[1]))
            elif k == 'modsq':
                assert ans == g[0] ** 2 + g[1] ** 2
            elif k == 'demoivre':
                assert ans == g[0] ** g[1]
            elif k == 'powre':
                assert ans == round(((1 + 1j) ** g[0]).real)
            elif k == 'cauchy':
                assert ans == 0
            elif k == 'winding':
                inside, times = g
                assert ans == (times if inside else 0)
                assert 'around an exterior point' not in spec['prompt'], spec['prompt']
            else:
                pytest.fail(f'unchecked kind {k}')


def test_number_foundations_answers():
    assert input_processing.calculate_answer(0, 0, 'nfnd', kind='repeat', params=(0, 3)) == 1
    assert input_processing.calculate_answer(0, 0, 'nfnd', kind='repeat', params=(1, 3)) == 4
    seen = set()
    for tier in TIERS:
        for spec in specs('nfnd', tier):
            k, g, ans = spec['kind'], given(spec), answer('nfnd', spec)
            seen.add(k)
            if k == 'repeat':
                whole, digit = g
                num = whole * 9 + digit
                assert ans == num // math.gcd(num, 9)
                assert '?' in spec['prompt']
            elif k == 'count':
                number = g[0]
                total = 0
                factor = 1
                while factor * factor <= number:
                    if number % factor == 0:
                        total += 1 if factor * factor == number else 2
                    factor += 1
                assert ans == total
            elif k == 'gcf':
                assert ans == math.gcd(*g)
            elif k == 'lcm':
                assert ans == g[0] // math.gcd(g[0], g[1]) * g[1]
            else:
                pytest.fail(f'unchecked kind {k}')
    assert seen == {'repeat', 'count', 'gcf', 'lcm'}


# --------------------------------------------------------------------------- #
# Terminal flow: menu, description, prompt and retry
# --------------------------------------------------------------------------- #

class Script:
    """Feeds scripted answers to input() and records everything shown."""

    def __init__(self, monkeypatch, answers):
        self.answers = list(answers)
        self.shown = []
        monkeypatch.setattr('builtins.input', self._input)
        monkeypatch.setattr('builtins.print', lambda *a, **k: self.shown.append(' '.join(map(str, a))))

    def _input(self, prompt=''):
        self.shown.append(str(prompt))
        if not self.answers:
            raise EOFError('script exhausted')
        return self.answers.pop(0)

    @property
    def text(self):
        return '\n'.join(self.shown)


@pytest.mark.parametrize('op', OPS)
def test_op_dict_has_title_symbol_and_description(op):
    info = main.MathBlitz().op_dict[op]
    assert len(info) >= 4
    assert info[0].strip() and len(info[3]) > 20


@pytest.mark.parametrize('choice,op', [
    ('5', 'nfnd'), ('6', 'disc'), ('7', 'comb'), ('8', 'dgeo'), ('9', 'cplx'),
])
def test_main_menu_lists_and_routes_new_subjects(monkeypatch, choice, op):
    routed = []

    class FakeOpMenu:
        def __init__(self, game, operation):
            routed.append(operation)

        def op_menu(self):
            pass

    monkeypatch.setattr(op_menu, 'OpMenu', FakeOpMenu)
    script = Script(monkeypatch, ['', choice, 'q'])
    main_menu.MainMenu().mathblitz(main.MathBlitz())
    assert routed == [op]
    title = main.MathBlitz().op_dict[op][0]
    assert title in script.text


@pytest.mark.parametrize('op', OPS)
def test_selecting_subject_shows_description_then_back(monkeypatch, op):
    game = main.MathBlitz()
    script = Script(monkeypatch, ['b'])
    op_menu.OpMenu(game, op).op_menu()
    assert game.op_dict[op][3] in script.text
    assert 'tier' in script.text.lower()


def test_correct_answer_scores_and_uses_text_prompt(monkeypatch):
    game = main.MathBlitz()
    spec = problem_generator.make_spec('comb', 1, random.Random(3))
    ans = answer('comb', spec)
    gen = problem_generator.ProblemGenerator(game, 'comb')
    script = Script(monkeypatch, [str(ans), 'b'])
    assert gen.get_usr_answer(0, 0, ans, prompt=spec['prompt']) is False
    assert game.score == 100
    assert spec['prompt'] in script.text


def test_retry_after_wrong_answer_repeats_the_same_question(monkeypatch):
    game = main.MathBlitz()
    spec = problem_generator.make_spec('cplx', 2, random.Random(5))
    ans = answer('cplx', spec)
    gen = problem_generator.ProblemGenerator(game, 'cplx')
    script = Script(monkeypatch, [str(ans + 1), '', str(ans), 'b'])
    gen.get_usr_answer(0, 0, ans, prompt=spec['prompt'])
    assert script.text.count(spec['prompt']) == 2, 'retry must re-show the subject question, not "0 Z 0"'
    assert game.score == 0  # -100 then +100


def test_retry_after_non_integer_input_repeats_the_same_question(monkeypatch):
    game = main.MathBlitz()
    spec = problem_generator.make_spec('disc', 1, random.Random(9))
    ans = answer('disc', spec)
    gen = problem_generator.ProblemGenerator(game, 'disc')
    script = Script(monkeypatch, ['abc', str(ans), 'b'])
    gen.get_usr_answer(0, 0, ans, prompt=spec['prompt'])
    assert script.text.count(spec['prompt']) == 2
    assert game.score == 100


def test_advanced_menu_full_round_trip(monkeypatch):
    """Pick tier 1, answer one problem correctly, back out twice."""
    game = main.MathBlitz()
    real = problem_generator.make_spec
    fixed = real('comb', 1, random.Random(11))
    monkeypatch.setattr(problem_generator, 'make_spec', lambda op, tier, rng=None: dict(fixed))
    ans = answer('comb', fixed)
    script = Script(monkeypatch, ['1', str(ans), 'b', 'b'])
    op_menu.OpMenu(game, 'comb').op_menu()
    assert game.score == 100
    assert fixed['prompt'] in script.text
