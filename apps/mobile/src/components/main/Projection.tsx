import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import Slider from "@react-native-community/slider";
import { combinedNetWorth, expectedAnnualRate, formatCurrency, Holdings, MARKET_RATE, project } from "@invapp/shared";
import { Card, Label } from "../ui";
import { NumberField } from "../forms";
import { useAccount } from "../../context/AccountContext";
import { getItem, setItem } from "../../lib/storage";
import { parseNumber } from "../../lib/format";
import { colors, font, radius, space, weight } from "../../theme";

const STORAGE_KEY = "invapp.prediction";
const MAX_YEARS = 40;
const CHART_HEIGHT = 220;
const PAD = { top: 12, right: 8, bottom: 24, left: 52 };

type RateSource = "holdings" | "market";
type Inputs = {
  currency: string;
  contribution: number;
  withdrawal: number;
  oneTimeAmount: number;
  oneTimeYear: number;
  years: number;
  rateSource: RateSource;
};
type SeriesKey = "keep" | "stop" | "withdraw";

const SERIES: { key: SeriesKey; label: string; color: string }[] = [
  { key: "keep", label: "Keep contributing", color: colors.green },
  { key: "stop", label: "Stop contributing", color: colors.blue },
  { key: "withdraw", label: "Withdraw", color: colors.orange },
];

function niceRound(value: number): number {
  if (value <= 0) return 0;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const n = value / magnitude;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * magnitude;
}

export function Projection({ portfolios }: { portfolios: Holdings[] }) {
  const { account, toUsd, fromUsd, convert } = useAccount();
  const currency = account?.defaultCurrency ?? "USD";
  const thisYear = new Date().getFullYear();

  const [inputs, setInputs] = useState<Inputs | null>(null);

  useEffect(() => {
    let cancelled = false;
    getItem(STORAGE_KEY)
      .then((raw) => (raw ? (JSON.parse(raw) as Partial<Inputs>) : null))
      .catch(() => null)
      .then((saved) => {
        if (cancelled) return;
        setInputs({
          currency: saved?.currency ?? currency,
          contribution: saved?.contribution ?? niceRound(fromUsd(500, currency)),
          withdrawal: saved?.withdrawal ?? 0,
          oneTimeAmount: saved?.oneTimeAmount ?? 0,
          oneTimeYear: Math.max(thisYear, saved?.oneTimeYear ?? thisYear + 5),
          years: saved?.years ?? 20,
          rateSource: saved?.rateSource === "market" ? "market" : "holdings",
        });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setInputs((prev) => {
      if (!prev || prev.currency === currency) return prev;
      const move = (v: number) => Math.round(convert(v, prev.currency, currency));
      return {
        ...prev,
        currency,
        contribution: move(prev.contribution),
        withdrawal: move(prev.withdrawal),
        oneTimeAmount: move(prev.oneTimeAmount),
      };
    });
  }, [currency, convert]);

  useEffect(() => {
    if (inputs) setItem(STORAGE_KEY, JSON.stringify(inputs)).catch(() => {});
  }, [inputs]);

  const startValue = useMemo(() => combinedNetWorth(portfolios, toUsd).total, [portfolios, toUsd]);
  const holdingsRate = useMemo(() => expectedAnnualRate(portfolios, toUsd), [portfolios, toUsd]);

  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  const projection = useMemo(() => {
    if (!inputs) return null;
    return project({
      startValue,
      annualRate: inputs.rateSource === "market" ? MARKET_RATE : holdingsRate,
      monthlyContribution: toUsd(inputs.contribution, inputs.currency),
      monthlyWithdrawal: toUsd(inputs.withdrawal, inputs.currency),
      oneTimeWithdrawal: {
        amount: toUsd(inputs.oneTimeAmount, inputs.currency),
        atYear: Math.min(inputs.oneTimeYear - thisYear, inputs.years),
      },
      years: inputs.years,
    });
  }, [inputs, startValue, holdingsRate, toUsd, thisYear]);

  if (!inputs || !projection) return null;

  const update = (patch: Partial<Inputs>) => setInputs((prev) => (prev ? { ...prev, ...patch } : prev));
  const money = (usd: number) => formatCurrency(fromUsd(usd, currency), currency);

  const visible = SERIES.filter(
    (s) =>
      s.key === "stop" ||
      (s.key === "keep" && inputs.contribution > 0) ||
      (s.key === "withdraw" && (inputs.withdrawal > 0 || inputs.oneTimeAmount > 0)),
  );

  const yMax = niceRound(Math.max(1, ...visible.flatMap((s) => projection[s.key])) * 1.05);
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = CHART_HEIGHT - PAD.top - PAD.bottom;
  const x = (year: number) => PAD.left + (year / inputs.years) * plotW;
  const y = (value: number) => PAD.top + plotH - (value / yMax) * plotH;
  const path = (values: number[]) => values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const yTicks = [0, 0.5, 1].map((f) => f * yMax);
  const xStep = inputs.years <= 10 ? 2 : inputs.years <= 20 ? 5 : 10;
  const xTicks = Array.from({ length: Math.floor(inputs.years / xStep) + 1 }, (_, i) => i * xStep);

  const track = (locationX: number) => {
    if (plotW <= 0) return;
    const year = Math.round(((locationX - PAD.left) / plotW) * inputs.years);
    setHover(Math.min(inputs.years, Math.max(0, year)));
  };

  const shownYear = hover ?? inputs.years;
  const oneTimeYearShown = Math.min(inputs.oneTimeYear, thisYear + inputs.years);
  const withdrawReasons = [
    inputs.withdrawal > 0 && `you kept withdrawing ${formatCurrency(inputs.withdrawal, currency)} monthly`,
    inputs.oneTimeAmount > 0 && `you withdrew ${formatCurrency(inputs.oneTimeAmount, currency)} in ${oneTimeYearShown}`,
  ].filter(Boolean);

  const contributionMax = Math.max(niceRound(fromUsd(10_000, currency)), inputs.contribution);
  const withdrawalMax = Math.max(niceRound(fromUsd(20_000, currency)), inputs.withdrawal);

  return (
    <Card>
      <Label>Projection</Label>

      <View style={styles.rates}>
        <RateOption
          selected={inputs.rateSource === "holdings"}
          onPress={() => update({ rateSource: "holdings" })}
          text={`Expected return ${(holdingsRate * 100).toFixed(1)}% a year, based on your holdings`}
        />
        <RateOption
          selected={inputs.rateSource === "market"}
          onPress={() => update({ rateSource: "market" })}
          text={`Average return ~${Math.round(MARKET_RATE * 100)}% a year, based on the S&P 500 long-term average`}
        />
      </View>

      <View style={styles.legend}>
        <Text style={styles.legendYear}>{thisYear + shownYear}</Text>
        {visible.map((s) => (
          <View key={s.key} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: s.color }]} />
            <Text style={styles.legendLabel}>{s.label}</Text>
            <Text style={styles.legendValue}>{money(projection[s.key][shownYear])}</Text>
          </View>
        ))}
        {visible.some((s) => s.key === "withdraw") && projection.runsOutAtYear != null ? (
          <Text style={styles.note}>Runs out in {thisYear + Math.ceil(projection.runsOutAtYear)}</Text>
        ) : null}
        {visible.some((s) => s.key === "withdraw") && withdrawReasons.length ? (
          <Text style={styles.note}>Because {withdrawReasons.join(" and ")}</Text>
        ) : null}
      </View>

      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderGrant={(e) => track(e.nativeEvent.locationX)}
        onResponderMove={(e) => track(e.nativeEvent.locationX)}
        onResponderRelease={() => setHover(null)}
        onResponderTerminate={() => setHover(null)}
        accessible
        accessibilityLabel={`Projected net worth over ${inputs.years} years`}
      >
        {width > 0 ? (
          <Svg width={width} height={CHART_HEIGHT}>
            {yTicks.map((t) => (
              <Line key={`g${t}`} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
            ))}
            {yTicks.map((t) => (
              <SvgText key={`t${t}`} x={PAD.left - 6} y={y(t) + 4} fontSize={10} fill={colors.textTertiary} textAnchor="end">
                {money(t)}
              </SvgText>
            ))}
            {xTicks.map((t) => (
              <SvgText
                key={`x${t}`}
                x={x(t)}
                y={CHART_HEIGHT - 6}
                fontSize={10}
                fill={colors.textTertiary}
                textAnchor={t === inputs.years ? "end" : t === 0 ? "start" : "middle"}
              >
                {String(thisYear + t)}
              </SvgText>
            ))}
            {visible.map((s) => (
              <Path key={s.key} d={path(projection[s.key])} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />
            ))}
            {hover != null ? (
              <>
                <Line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke={colors.textTertiary} strokeWidth={1} strokeDasharray="3 3" />
                {visible.map((s) => (
                  <Circle key={s.key} cx={x(hover)} cy={y(projection[s.key][hover])} r={4} fill={s.color} />
                ))}
              </>
            ) : null}
          </Svg>
        ) : (
          <View style={{ height: CHART_HEIGHT }} />
        )}
      </View>

      <SliderRow
        label="Monthly contribution"
        value={inputs.contribution}
        max={contributionMax}
        display={formatCurrency(inputs.contribution, currency)}
        onChange={(v) => update({ contribution: v })}
      />
      <SliderRow
        label="Monthly withdrawal"
        value={inputs.withdrawal}
        max={withdrawalMax}
        display={formatCurrency(inputs.withdrawal, currency)}
        onChange={(v) => update({ withdrawal: v })}
      />
      <SliderRow
        label="Years"
        value={inputs.years}
        min={1}
        max={MAX_YEARS}
        step={1}
        display={String(inputs.years)}
        onChange={(v) => update({ years: v })}
      />

      <NumberField
        label="One-time withdrawal"
        value={inputs.oneTimeAmount ? String(inputs.oneTimeAmount) : ""}
        placeholder="0"
        onChangeText={(v) => update({ oneTimeAmount: Math.max(0, parseNumber(v) || 0) })}
      />
      {inputs.oneTimeAmount > 0 ? (
        <SliderRow
          label="In year"
          value={oneTimeYearShown}
          min={thisYear}
          max={thisYear + inputs.years}
          step={1}
          display={String(oneTimeYearShown)}
          onChange={(v) => update({ oneTimeYear: v })}
        />
      ) : null}
    </Card>
  );
}

function RateOption({ selected, onPress, text }: { selected: boolean; onPress: () => void; text: string }) {
  return (
    <Pressable onPress={onPress} style={styles.rate} accessibilityRole="radio" accessibilityState={{ selected }}>
      <View style={[styles.radio, selected && styles.radioOn]} />
      <Text style={styles.rateText}>{text}</Text>
    </Pressable>
  );
}

function SliderRow({
  label,
  value,
  min = 0,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.slider}>
      <View style={styles.sliderHead}>
        <Label>{label}</Label>
        <Text style={styles.sliderValue}>{display}</Text>
      </View>
      <Slider
        minimumValue={min}
        maximumValue={max}
        step={step ?? Math.max(1, Math.round(max / 100))}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={colors.primary}
        maximumTrackTintColor={colors.borderStrong}
        thumbTintColor={colors.text}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rates: { gap: space.sm },
  rate: { flexDirection: "row", alignItems: "center", gap: 10 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.borderStrong },
  radioOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  rateText: { flex: 1, color: colors.textSecondary, fontSize: font.body, lineHeight: 19 },
  legend: { gap: 6 },
  legendYear: { color: colors.textSecondary, fontSize: font.label, fontWeight: weight.semiBold },
  legendItem: { flexDirection: "row", alignItems: "center", gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: radius.pill },
  legendLabel: { flex: 1, color: colors.text, fontSize: font.body },
  legendValue: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
  note: { color: colors.textTertiary, fontSize: font.label },
  slider: { gap: 2 },
  sliderHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sliderValue: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
});
