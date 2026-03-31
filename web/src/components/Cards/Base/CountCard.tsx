import React from 'react';

interface CountCardProps {
  data: any[];
}

export const CountCard: React.FC<CountCardProps> = ({ data }) => {
  const getCount = (): number => {
    if (data.length === 0) return 0;

    const firstRow = data[0];
    const firstValue = Object.values(firstRow)[0] as number;

    return firstValue;
  };

  const count = getCount();

  return (
    <div className="flex flex-col justify-center items-center h-full gap-4">
      <div className="text-6xl font-bold text-theme-primary leading-none">{count.toLocaleString()}</div>
      <div className="text-xl text-theme-text-secondary uppercase tracking-wider">Results</div>
    </div>
  );
};
