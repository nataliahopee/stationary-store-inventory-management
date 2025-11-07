<?php
namespace App\Exports\Sheets;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithStyles;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class SummarySheet implements FromArray, WithTitle, ShouldAutoSize, WithStyles
{
    protected $rows;
    protected $title;

    public function __construct(array $rows = [], string $title = 'Summary')
    {
        $this->rows = $rows;
        $this->title = $title;
    }

    public function array(): array
    {
        // expected array of rows, each row being an array [label, value]
        return $this->rows;
    }

    public function title(): string
    {
        return 'Summary';
    }

    // Optional: apply some light styles (bold first column)
    public function styles(Worksheet $sheet)
    {
        // bold the left column labels (A)
        $sheet->getStyle('A1:A' . max(1, count($this->rows)))->getFont()->setBold(true);
        return [];
    }
}
