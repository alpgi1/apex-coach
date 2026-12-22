import { Colors } from '../../constants/theme';
import { Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { formatVolume } from '../../utils/formatters';

interface VolumeBarChartProps {
    data: { label: string; value: number }[];
}

export default function VolumeBarChart({ data }: VolumeBarChartProps) {
    const barData = data.map((d) => ({
        value: d.value,
        label: d.label,
        frontColor: Colors.brand,
        topLabelComponent: () => (
            <Text
                style={{
                    color: Colors.muted,
                    fontSize: 9,
                    marginBottom: 4,
                    textAlign: 'center',
                }}
            >
                {d.value > 0 ? formatVolume(d.value) : ''}
            </Text>
        ),
    }));

    const maxValue = Math.max(...data.map((d) => d.value), 100);

    return (
        <View>
            <BarChart
                data={barData}
                barWidth={28}
                spacing={12}
                noOfSections={4}
                maxValue={Math.ceil((maxValue * 1.15) / 100) * 100}
                backgroundColor="transparent"
                yAxisColor="transparent"
                xAxisColor={Colors.muted}
                yAxisTextStyle={{ color: Colors.muted, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: Colors.muted, fontSize: 9 }}
                hideRules={false}
                rulesColor={Colors.muted}
                roundedTop
                isAnimated
                animationDuration={600}
                disablePress
                yAxisLabelWidth={40}
                scrollToEnd
                scrollAnimation
                formatYLabel={(label: string) => formatVolume(Number(label))}
            />
        </View>
    );
}
