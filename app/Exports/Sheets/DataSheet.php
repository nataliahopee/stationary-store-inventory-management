<?php
namespace App\Exports\Sheets;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;

class DataSheet implements FromArray, WithTitle, WithEvents
{
    protected $rows;

    public function __construct(array $rows)
    {
        $this->rows = $rows;
    }

    public function array(): array
    {
        return $this->rows;
    }

    public function title(): string
    {
        return 'Data';
    }

    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event) {
                $sheet = $event->sheet->getDelegate();

                // temukan kolom terakhir di sheet (mis. 'K')
                $highestColumn = $sheet->getHighestColumn();

                // range header (A1 sampai kolom terakhir baris 1)
                $headerRange = 'A1:' . $highestColumn . '1';

                // background pink muda (MistyRose #FFE4E1 -> ARGB 'FFFFE4E1')
                $sheet->getStyle($headerRange)->getFill()
                    ->setFillType(Fill::FILL_SOLID)
                    ->getStartColor()
                    ->setARGB('FFFFE4E1');

                // font coklat bold (SaddleBrown #8B4513 -> ARGB 'FF8B4513')
                $sheet->getStyle($headerRange)->getFont()->setBold(true)
                    ->getColor()->setARGB('FF8B4513');

                // optional: center header vertical & horizontal
                $sheet->getStyle($headerRange)->getAlignment()->setHorizontal(\PhpOffice\PhpSpreadsheet\Style\Alignment::HORIZONTAL_CENTER);
                $sheet->getStyle($headerRange)->getAlignment()->setVertical(\PhpOffice\PhpSpreadsheet\Style\Alignment::VERTICAL_CENTER);

                // autosize columns A..highestColumn
                for ($col = 'A'; $col <= $highestColumn; $col++) {
                    $sheet->getColumnDimension($col)->setAutoSize(true);
                }
            },
        ];
    }
}
