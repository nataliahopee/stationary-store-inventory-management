<?php
namespace App\Exports\Sheets;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;

class CombinedSheet implements FromArray, WithTitle, ShouldAutoSize
{
    protected $rows;
    protected $title;

    /**
     * $rows = array of rows (each row = array of cell values)
     */
    public function __construct(array $rows = [], string $title = 'Incoming Transactions Report')
    {
        $this->rows = $rows;
        $this->title = $title;
    }

    public function array(): array
    {
        return $this->rows;
    }

    public function title(): string
    {
        return $this->title ?: 'Report';
    }
}
