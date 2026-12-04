import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { db } from './db';
import { CATEGORIE, Categoria, oggi } from './models';

@Component({
  selector: 'app-add-expense',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatButtonToggleModule, MatSnackBarModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="salva()" class="box">
      <mat-form-field appearance="outline">
        <mat-label>Importo (€)</mat-label>
        <input matInput type="number" inputmode="decimal" step="0.01" formControlName="importo" />
      </mat-form-field>
      <mat-button-toggle-group formControlName="categoria" class="cat">
        @for (c of categorie; track c) { <mat-button-toggle [value]="c">{{ c }}</mat-button-toggle> }
      </mat-button-toggle-group>
      <mat-form-field appearance="outline">
        <mat-label>Nota (facoltativa)</mat-label>
        <input matInput formControlName="nota" />
      </mat-form-field>
      <button mat-flat-button type="submit" [disabled]="form.invalid">Aggiungi spesa</button>
    </form>`,
  styles: [`.box{display:flex;flex-direction:column;gap:12px;padding:16px}
            .cat{display:grid;grid-template-columns:1fr 1fr}`],
})
export class AddExpenseComponent {
  private fb = inject(FormBuilder);
  private snack = inject(MatSnackBar);
  categorie = CATEGORIE;
  form = this.fb.group({
    importo: [null as number | null, [Validators.required, Validators.min(0.01)]],
    categoria: ['Sopravvivenza' as Categoria],
    nota: [''],
  });

  async salva() {
    const v = this.form.getRawValue();
    await db.spese.add({ data: oggi(), importo: Number(v.importo), categoria: v.categoria!, nota: v.nota || undefined });
    this.form.patchValue({ importo: null, nota: '' });
    this.snack.open('Spesa aggiunta', undefined, { duration: 1500 });
  }
}
