import { msg } from '../../i18n/language';
import { useUserStore } from '../../store/userStore';
import { Colors } from '../../constants/theme';
import { Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

interface WeightLineChartProps {
    data: { date: string; weightKg: number }[]; // oldest → newest
}

export default function WeightLineChart({ data }: WeightLineChartProps) {
    const lb = useUserStore((s) => s.weightUnit === 'LBS');
    if (lb) data = data.map((d) => ({ ...d, weightKg: d.weightKg / 0.45359237 }));
    if (data.length < 2) return null;

    const lineData = data.map((d) => ({
        value: d.weightKg,
        label: d.date.slice(5), // "MM-DD"
        dataPointText: '',
    }));

    const values = data.map((d) => d.weightKg);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const padding = Math.max((maxVal - minVal) * 0.3, 1);

    return (
        <View>
            <LineChart
                data={lineData}
                color={Colors.brand}
                thickness={3}
                curved
                isAnimated
                animationDuration={800}
                backgroundColor="transparent"
                yAxisColor="transparent"
                xAxisColor="transparent"
                yAxisTextStyle={{ color: Colors.muted, fontSize: 11, fontFamily: 'Outfit_400Regular' }}
                xAxisLabelTextStyle={{ color: Colors.muted, fontSize: 11, fontFamily: 'Outfit_400Regular' }}
                rulesColor={Colors.muted}
                rulesType="solid"
                dataPointsColor={Colors.ink}
                dataPointsRadius={4}
                maxValue={Math.ceil(maxVal + padding)}
                noOfSections={4}
                yAxisLabelWidth={45}
                formatYLabel={(label: string) => `${Number(label).toFixed(0)}${lb ? 'lb' : 'kg'}`}
                scrollAnimation
                hideDataPoints={data.length > 15}
                startFillColor="rgba(64,83,223,0.4)"
                endFillColor="rgba(64,83,223,0.0)"
                startOpacity={0.8}
                endOpacity={0.0}
                areaChart
            />
            {minVal === maxVal && (
                <Text style={{ color: Colors.muted, fontSize: 11, textAlign: 'center', marginTop: 4 }}>
                    {msg('Değişimi görmek için daha fazla ölçüm ekle')}
                </Text>
            )}
        </View>
    );
}
